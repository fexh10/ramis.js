import { createCanvasLayer, paintStroke } from './canvas'
import type { CanvasSize } from './canvas'
import type { LaserPointerOptions } from './config'
import { appendStrokePoint } from './geometry'
import type { StrokePoint, StrokePath } from './geometry'

type LaserSettings = Required<LaserPointerOptions>
interface LaserStroke extends LaserSettings {
  points: StrokePoint[]
}
interface ReleasedStroke {
  path: StrokePath
  bounds: { left: number; top: number; right: number; bottom: number }
  fadeStart: number
  fadeDuration: number
}

function paintLaserStroke(
  context: CanvasRenderingContext2D,
  path: StrokePath,
  size: CanvasSize,
) {
  const { color, thickness } = path
  const width = (thickness * (size.strokeHeight ?? size.height)) / 1000
  context.save()
  context.shadowColor = color
  // Canvas shadows use backing-buffer units regardless of the current transform.
  context.shadowBlur = width * size.pixelRatio * 0.9
  paintStroke(context, { ...path, thickness: thickness * 1.4 }, size, 0, 0.3)
  context.restore()

  const rgb = Number.parseInt(color.slice(1), 16)
  const brightness =
    0.2126 * (rgb >> 16) + 0.7152 * ((rgb >> 8) & 255) + 0.0722 * (rgb & 255)
  if (brightness > 200) {
    // Keep pale beam colors distinguishable on white content.
    paintStroke(
      context,
      { ...path, color: '#182336', thickness: thickness * 1.22 },
      size,
      0,
      0.5,
    )
  }
  paintStroke(context, path, size)
  paintStroke(
    context,
    { ...path, color: '#ffffff', thickness: thickness * 0.28 },
    size,
  )
}

export function createLaser(canvas: HTMLCanvasElement) {
  const layer = createCanvasLayer(canvas)
  let fadeBuffer: CanvasRenderingContext2D | null | undefined
  let size: CanvasSize = { width: 0, height: 0, pixelRatio: 1 }
  let active: LaserStroke | undefined
  let completed: ReleasedStroke[] = []
  let frame: number | undefined
  let wake: ReturnType<typeof setTimeout> | undefined

  function schedule() {
    clearTimeout(wake)
    wake = undefined
    frame ??= requestAnimationFrame(paint)
  }

  function paintFadingStroke(
    context: CanvasRenderingContext2D,
    { path, bounds }: ReleasedStroke,
    opacity: number,
  ) {
    const scaleX = canvas.width / size.width
    const scaleY = canvas.height / size.height
    const margin =
      (path.thickness * (size.strokeHeight ?? size.height) * 3) / 1000 + 2
    const left = Math.max(
      0,
      Math.floor((bounds.left * size.width - margin) * scaleX),
    )
    const top = Math.max(
      0,
      Math.floor((bounds.top * size.height - margin) * scaleY),
    )
    const right = Math.min(
      canvas.width,
      Math.ceil((bounds.right * size.width + margin) * scaleX),
    )
    const bottom = Math.min(
      canvas.height,
      Math.ceil((bounds.bottom * size.height + margin) * scaleY),
    )
    const width = right - left
    const height = bottom - top
    if (width <= 0 || height <= 0) return

    if (fadeBuffer === undefined) {
      const buffer = canvas.ownerDocument.createElement('canvas')
      buffer.width = 0
      buffer.height = 0
      fadeBuffer = buffer.getContext('2d')
    }
    if (!fadeBuffer) return
    const buffer = fadeBuffer.canvas
    if (buffer.width < width) buffer.width = width
    if (buffer.height < height) buffer.height = height
    fadeBuffer.setTransform(1, 0, 0, 1, 0, 0)
    fadeBuffer.clearRect(0, 0, width, height)
    fadeBuffer.setTransform(scaleX, 0, 0, scaleY, -left, -top)
    paintLaserStroke(fadeBuffer, path, size)

    // Fade the completed composite so the glow, stroke, and core retain their balance.
    context.globalAlpha = opacity
    context.drawImage(
      buffer,
      0,
      0,
      width,
      height,
      left / scaleX,
      top / scaleY,
      width / scaleX,
      height / scaleY,
    )
    context.globalAlpha = 1
  }

  function paint(now: number) {
    frame = undefined
    clearTimeout(wake)
    wake = undefined
    completed = completed.filter(
      ({ fadeStart, fadeDuration }) => now < fadeStart + fadeDuration,
    )
    if (size.width && size.height) {
      layer.clear(size)
      if (active || completed.length) {
        const context = layer.get(size)
        if (context) {
          for (const stroke of completed) {
            const { path, fadeStart, fadeDuration } = stroke
            if (now <= fadeStart) paintLaserStroke(context, path, size)
            else
              paintFadingStroke(
                context,
                stroke,
                1 - (now - fadeStart) / fadeDuration,
              )
          }
          if (active) paintLaserStroke(context, active, size)
        }
      }
    }

    let nextFade = Infinity
    for (const stroke of completed)
      nextFade = Math.min(nextFade, stroke.fadeStart)
    if (nextFade <= now) schedule()
    else if (Number.isFinite(nextFade))
      wake = setTimeout(schedule, Math.min(nextFade - now, 2_147_483_647))
  }

  return {
    resize(next: CanvasSize) {
      if (
        next.width === size.width &&
        next.height === size.height &&
        next.pixelRatio === size.pixelRatio &&
        next.strokeHeight === size.strokeHeight
      )
        return
      size = next
      if (size.width && size.height) layer.resize(size)
      if (active || completed.length) schedule()
    },
    begin(settings: LaserSettings, point: StrokePoint) {
      active = { ...settings, points: [point] }
      schedule()
    },
    add(point: StrokePoint) {
      if (active && appendStrokePoint(active.points, point)) schedule()
    },
    finish() {
      if (!active) return
      const { x, y } = active.points[0]
      const bounds = { left: x, top: y, right: x, bottom: y }
      for (const point of active.points) {
        bounds.left = Math.min(bounds.left, point.x)
        bounds.top = Math.min(bounds.top, point.y)
        bounds.right = Math.max(bounds.right, point.x)
        bounds.bottom = Math.max(bounds.bottom, point.y)
      }
      completed.push({
        path: active,
        bounds,
        fadeStart: performance.now() + active.lingerDuration,
        fadeDuration: active.fadeDuration,
      })
      active = undefined
      schedule()
    },
    cancelGesture() {
      if (!active) return
      active = undefined
      schedule()
    },
    clear() {
      active = undefined
      completed = []
      fadeBuffer = undefined
      if (frame !== undefined) cancelAnimationFrame(frame)
      clearTimeout(wake)
      frame = undefined
      wake = undefined
      layer.clear(size)
    },
  }
}
