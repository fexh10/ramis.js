import type { StrokePath, StrokePoint } from './geometry'

export interface CanvasSize {
  width: number
  height: number
  pixelRatio: number
  strokeHeight?: number
}

export function createCanvasLayer(canvas: HTMLCanvasElement) {
  let context: CanvasRenderingContext2D | null | undefined

  function resize({ width, height, pixelRatio }: CanvasSize) {
    if (!context) return
    const pixelWidth = Math.max(1, Math.round(width * pixelRatio))
    const pixelHeight = Math.max(1, Math.round(height * pixelRatio))
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight
    context.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0)
  }

  return {
    resize,
    get(size: CanvasSize) {
      if (context === undefined) {
        context = canvas.getContext('2d')
        resize(size)
      }
      return context
    },
    clear(size: CanvasSize) {
      context?.clearRect(0, 0, size.width, size.height)
    },
  }
}

export function paintStroke(
  context: CanvasRenderingContext2D,
  stroke: StrokePath,
  { width, height, strokeHeight = height }: CanvasSize,
  offset = 0,
  opacity = 1,
) {
  const { points, color, thickness } = stroke
  if (offset >= points.length) return
  const lineWidth = (thickness * strokeHeight) / 1000
  context.lineWidth = lineWidth
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.strokeStyle = color
  context.fillStyle = color
  context.globalAlpha = opacity
  context.beginPath()
  const dots: StrokePoint[] = []
  if (offset && !points[offset].start) {
    const previous = points[offset - 1]
    context.moveTo(previous.x * width, previous.y * height)
  }
  for (let index = offset; index < points.length; index++) {
    const point = points[index]
    if (index === 0 || point.start) {
      context.moveTo(point.x * width, point.y * height)
      if (!points[index + 1] || points[index + 1].start) dots.push(point)
    } else {
      context.lineTo(point.x * width, point.y * height)
    }
  }
  context.stroke()
  if (dots.length) {
    context.beginPath()
    for (const point of dots) {
      const x = point.x * width
      const y = point.y * height
      context.moveTo(x + lineWidth / 2, y)
      context.arc(x, y, lineWidth / 2, 0, Math.PI * 2)
    }
    context.fill()
  }
  context.globalAlpha = 1
}
