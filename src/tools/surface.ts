import { isEditorPointer } from '../core/editable'
import { createCanvasLayer, paintStroke } from './canvas'
import type { CanvasSize } from './canvas'
import type { LaserPointerOptions, PresentationTool } from './config'
import {
  appendStrokePoint,
  clipToSlide,
  isOnSlide,
  strokeHit,
  toSlidePoint,
} from './geometry'
import type { Point, Stroke, StrokePoint, StrokeStyle } from './geometry'
import type { AnnotationHistory, AnnotationSlide } from './history'
import { createLaser } from './laser'
import { bindPointerGesture } from './pointerGesture'

export interface SurfaceOptions {
  slide: AnnotationSlide
  slideElement: HTMLElement
  tool: PresentationTool
  suspended: boolean
  fullscreen: boolean
  pen: StrokeStyle
  highlighter: StrokeStyle & { opacity: number }
  eraserSize: number
  laser: Required<LaserPointerOptions>
}

interface GestureBase {
  paused: boolean
}

type Gesture =
  | (GestureBase & {
      stroke: Stroke & { points: StrokePoint[] }
      painted: number
    })
  | (GestureBase & {
      removed: Set<Stroke>
      previous: Point | undefined
      size: number
    })
  | (GestureBase & { laser: true })

export function createAnnotationSurface(
  surface: HTMLDivElement,
  slideCanvas: HTMLElement,
  viewport: HTMLElement,
  root: HTMLElement,
  canvases: {
    annotations: HTMLCanvasElement
    preview: HTMLCanvasElement
    effects: HTMLCanvasElement
  },
  history: AnnotationHistory,
) {
  const annotations = createCanvasLayer(canvases.annotations)
  const preview = createCanvasLayer(canvases.preview)
  const laser = createLaser(canvases.effects)
  const isGecko = window.CSS?.supports('-moz-appearance', 'none') ?? false
  let options: SurfaceOptions | undefined
  let size: CanvasSize = { width: 0, height: 0, pixelRatio: 1 }
  let gesture: Gesture | undefined
  let cursor: Point | undefined
  let dirty = false
  let frame: number | undefined
  let stopWatchingTransition: (() => void) | undefined

  function paintAnnotations() {
    annotations.clear(size)
    if (!options || !size.width || !size.height) return
    const strokes = history.get(options.slide).strokes
    if (!strokes.length) return
    const context = annotations.get(size)
    if (!context) return
    const removed =
      gesture && 'removed' in gesture ? gesture.removed : undefined
    for (const stroke of strokes) {
      if (!removed?.has(stroke))
        paintStroke(context, stroke, size, 0, stroke.opacity)
    }
  }

  function paintPreview() {
    if (!options || !size.width || !size.height) return
    if (gesture && 'stroke' in gesture) {
      const context = preview.get(size)
      if (!context) return
      canvases.preview.style.opacity = String(gesture.stroke.opacity ?? 1)
      paintStroke(context, gesture.stroke, size, gesture.painted)
      gesture.painted = gesture.stroke.points.length
      return
    }
    preview.clear(size)
    canvases.preview.style.opacity = '1'
    if (!cursor || !isOnSlide(cursor)) return
    const context = preview.get(size)
    if (!context) return
    const diameter =
      gesture && 'removed' in gesture ? gesture.size : options.eraserSize
    const x = cursor.x * size.width
    const y = cursor.y * size.height
    const radius = (diameter * size.height) / 2000
    context.beginPath()
    context.arc(x, y, radius, 0, Math.PI * 2)
    context.strokeStyle = '#fff'
    context.lineWidth = 3
    context.stroke()
    context.strokeStyle = '#182336'
    context.lineWidth = 1
    context.stroke()
  }

  function paintInput() {
    frame = undefined
    if (dirty) paintAnnotations()
    dirty = false
    paintPreview()
  }

  function schedule() {
    frame ??= requestAnimationFrame(paintInput)
  }

  function clearPreview() {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    dirty = false
    preview.clear(size)
  }

  function cancelGesture() {
    const previous = gesture
    gesture = undefined
    cursor = undefined
    clearPreview()
    if (previous && 'laser' in previous) laser.cancelGesture()
    if (previous && 'removed' in previous && previous.removed.size)
      paintAnnotations()
  }

  function resetInput() {
    input.cancel()
    cursor = undefined
    clearPreview()
    laser.clear()
  }

  let previousOffset = { left: NaN, top: NaN }
  function layout() {
    const bounds = slideCanvas.getBoundingClientRect()
    const parent = viewport.getBoundingClientRect()
    const left = bounds.left - parent.left
    const top = bounds.top - parent.top
    const offsetChanged =
      left !== previousOffset.left || top !== previousOffset.top
    const { width, height } = bounds
    if (offsetChanged || width !== size.width || height !== size.height)
      resetInput()
    if (offsetChanged) {
      surface.style.left = left + 'px'
      surface.style.top = top + 'px'
      previousOffset = { left, top }
    }
    const pixelRatio = window.devicePixelRatio || 1
    if (
      width === size.width &&
      height === size.height &&
      pixelRatio === size.pixelRatio
    )
      return
    size = { width, height, pixelRatio }
    surface.style.width = width + 'px'
    surface.style.height = height + 'px'
    laser.resize(size)
    if (!width || !height) return
    annotations.resize(size)
    preview.resize(size)
    preview.clear(size)
    if (gesture && 'stroke' in gesture) gesture.painted = 0
    paintAnnotations()
    paintPreview()
  }

  function overControls(x: number, y: number) {
    return (
      root.hasAttribute('data-fullscreen') &&
      document.elementFromPoint?.(x, y)?.closest('[data-ramis-controls]')
        ?.parentElement === root
    )
  }

  function watchSlideTransition(section: HTMLElement) {
    stopWatchingTransition?.()
    stopWatchingTransition = undefined
    const phase = section.getAttribute('data-auto-animate')
    const targets =
      phase === 'running'
        ? [section, ...section.querySelectorAll('[data-auto-animate-target]')]
        : [section]
    const animations = new Set(
      targets.flatMap((target) =>
        (target.getAnimations?.() ?? []).filter(
          (animation) =>
            (animation.pending || animation.playState === 'running') &&
            'transitionProperty' in animation &&
            (target !== section ||
              animation.transitionProperty === 'transform' ||
              animation.transitionProperty === 'opacity'),
        ),
      ),
    )
    if (phase !== 'pending' && !animations.size) return

    resetInput()
    surface.setAttribute('data-slide-transition', '')
    function settle(this: Animation) {
      this.removeEventListener('finish', settle)
      this.removeEventListener('cancel', settle)
      animations.delete(this)
      if (!animations.size && phase !== 'pending') {
        stopWatchingTransition?.()
        stopWatchingTransition = undefined
        layout()
      }
    }
    for (const animation of animations) {
      animation.addEventListener('finish', settle, { once: true })
      animation.addEventListener('cancel', settle, { once: true })
    }
    stopWatchingTransition = () => {
      for (const animation of animations) {
        animation.removeEventListener('finish', settle)
        animation.removeEventListener('cancel', settle)
      }
      surface.removeAttribute('data-slide-transition')
    }
  }

  function sample(event: PointerEvent, bounds: DOMRectReadOnly) {
    if (!options || !bounds.width || !bounds.height) return
    const point = toSlidePoint(event.clientX, event.clientY, bounds)
    if (overControls(event.clientX, event.clientY)) {
      if (gesture) {
        gesture.paused = true
        if ('previous' in gesture) gesture.previous = undefined
      }
      cursor = undefined
      return
    }
    if (options.tool === 'eraser') {
      cursor = isOnSlide(point) ? point : undefined
      if (!gesture || !('removed' in gesture)) return
      const segment = clipToSlide(gesture.previous ?? point, point)
      gesture.previous = point
      if (!segment) return
      for (const stroke of history.get(options.slide).strokes) {
        if (
          !gesture.removed.has(stroke) &&
          strokeHit(
            stroke,
            segment[0],
            segment[1],
            gesture.size,
            bounds.width / bounds.height,
          )
        ) {
          gesture.removed.add(stroke)
          dirty = true
        }
      }
    } else if (gesture) {
      const sample = { ...point, start: gesture.paused }
      if ('laser' in gesture) laser.add(sample)
      else if ('stroke' in gesture)
        appendStrokePoint(gesture.stroke.points, sample)
      gesture.paused = false
    }
  }

  function drawBounds(event: Event, x: number, y: number) {
    if (
      !options ||
      options.suspended ||
      stopWatchingTransition ||
      options.tool === 'pointer' ||
      isEditorPointer(event)
    )
      return
    const bounds = surface.getBoundingClientRect()
    if (
      bounds.width > 0 &&
      bounds.height > 0 &&
      isOnSlide(toSlidePoint(x, y, bounds)) &&
      !overControls(x, y)
    )
      return bounds
  }

  function start(event: PointerEvent) {
    const bounds = drawBounds(event, event.clientX, event.clientY)
    if (!bounds || !options || options.tool === 'pointer') return false
    const point = toSlidePoint(event.clientX, event.clientY, bounds)
    event.stopPropagation()
    root.focus({ preventScroll: true })
    const { tool } = options
    if (tool === 'laser') {
      gesture = { laser: true, paused: false }
      laser.begin(options.laser, point)
      return true
    }
    if (tool === 'eraser') {
      gesture = {
        removed: new Set(),
        previous: undefined,
        size: options.eraserSize,
        paused: false,
      }
    } else {
      gesture = {
        stroke: { tool, ...options[tool], points: [] },
        painted: 0,
        paused: false,
      }
    }
    sample(event, bounds)
    schedule()
    return true
  }

  function move(events: readonly PointerEvent[]) {
    const bounds = surface.getBoundingClientRect()
    for (const event of events) sample(event, bounds)
    if (options?.tool !== 'laser') schedule()
  }

  function finish(event?: PointerEvent) {
    if (!options || !gesture) return
    if (event) sample(event, surface.getBoundingClientRect())
    const completed = gesture
    gesture = undefined
    clearPreview()
    if ('laser' in completed) laser.finish()
    else if ('stroke' in completed) {
      if (completed.stroke.points.length)
        history.draw(options.slide, completed.stroke)
    } else {
      history.erase(options.slide, completed.removed)
      if (event?.pointerType === 'touch') cursor = undefined
      paintPreview()
    }
  }

  // Keep the visual layer above the slide, with hit testing on the slide
  // itself so editors can receive the original pointer event.
  const input = bindPointerGesture(
    viewport,
    {
      start,
      move,
      finish,
      cancel: cancelGesture,
      hover(event) {
        if (
          options?.tool !== 'eraser' ||
          options.suspended ||
          stopWatchingTransition
        )
          return
        if (isEditorPointer(event)) cursor = undefined
        else sample(event, surface.getBoundingClientRect())
        schedule()
      },
      leave() {
        cursor = undefined
        if (!gesture) preview.clear(size)
      },
    },
    surface,
  )

  function preventDrawClick(event: MouseEvent) {
    if (event.detail === 0 || !drawBounds(event, event.clientX, event.clientY))
      return
    event.preventDefault()
    event.stopPropagation()
  }
  viewport.addEventListener('click', preventDrawClick, true)

  // Changing touch-action or user-select on slide descendants can make Gecko
  // drop their text. Pointer down already prevents selection on drawing
  // gestures. Cancel the corresponding touch default to prevent pan.
  function preventTouchScroll(event: TouchEvent) {
    if (
      event.cancelable &&
      Array.from(event.changedTouches).some(({ clientX, clientY }) =>
        drawBounds(event, clientX, clientY),
      )
    )
      event.preventDefault()
  }

  const unsubscribe = history.subscribe(() => {
    if (gesture && !('laser' in gesture)) input.cancel()
    paintAnnotations()
  })
  // Engines can resize the visible canvas using transforms without a box resize.
  const mutationObserver = new MutationObserver(layout)
  mutationObserver.observe(slideCanvas, {
    attributes: true,
    attributeFilter: ['style'],
  })
  // Reveal starts Auto-Animate on the next frame after the slide changes.
  const motionObserver = new MutationObserver(() => {
    if (options) watchSlideTransition(options.slideElement)
  })

  let resolution: MediaQueryList | undefined
  function watchResolution() {
    resolution?.removeEventListener('change', watchResolution)
    resolution = window.matchMedia?.(
      '(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)',
    )
    resolution?.addEventListener('change', watchResolution)
    layout()
  }
  window.addEventListener('resize', layout)
  watchResolution()

  return {
    layout,
    update(next: SurfaceOptions) {
      const needsTouchHandler = isGecko || next.fullscreen
      const hadTouchHandler = !!options && (isGecko || options.fullscreen)
      if (needsTouchHandler !== hadTouchHandler) {
        surface.toggleAttribute('data-ramis-touch-handler', needsTouchHandler)
        if (needsTouchHandler)
          viewport.addEventListener('touchstart', preventTouchScroll, {
            capture: true,
            passive: false,
          })
        else
          viewport.removeEventListener('touchstart', preventTouchScroll, true)
      }
      const slideChanged =
        !options ||
        next.slide !== options.slide ||
        next.slideElement !== options.slideElement
      if (
        slideChanged ||
        next.tool !== options?.tool ||
        next.suspended !== options?.suspended ||
        next.fullscreen !== options?.fullscreen
      ) {
        resetInput()
        if (slideChanged) {
          motionObserver.disconnect()
          watchSlideTransition(next.slideElement)
          motionObserver.observe(next.slideElement, {
            attributes: true,
            attributeFilter: ['data-auto-animate'],
          })
        }
        options = next
        paintAnnotations()
      } else {
        options = next
        if (cursor) schedule()
      }
    },
    destroy() {
      stopWatchingTransition?.()
      unsubscribe()
      mutationObserver.disconnect()
      motionObserver.disconnect()
      resolution?.removeEventListener('change', watchResolution)
      window.removeEventListener('resize', layout)
      viewport.removeEventListener('click', preventDrawClick, true)
      viewport.removeEventListener('touchstart', preventTouchScroll, true)
      surface.removeAttribute('data-ramis-touch-handler')
      input.destroy()
      resetInput()
    },
  }
}
