import { useIsomorphicLayoutEffect } from '../useIsomorphicLayoutEffect.js'
import { useRef } from 'react'
import type { RefObject } from 'react'
import { isEditorPointer } from '../../core/editable'
import { bindPointerGesture } from '../../tools/pointerGesture'
import { isOnSlide, toSlidePoint } from '../../tools/geometry'
import { createLaser } from '../../tools/laser'
import type { LaserPointerOptions } from '../../tools/config'
import { usePresentation } from '../context'
import { useTools } from './context'

export function PanelLaser({
  contentRef,
}: {
  contentRef: RefObject<HTMLDivElement | null>
}) {
  const { laser: settings, slideCanvas } = useTools()
  const { isFullscreen } = usePresentation()
  const settingsRef = useRef<Required<LaserPointerOptions>>(settings)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useIsomorphicLayoutEffect(() => {
    settingsRef.current = settings
  }, [settings])

  useIsomorphicLayoutEffect(() => {
    const canvas = canvasRef.current!
    const content = contentRef.current!
    const slide = slideCanvas.current
    const laser = createLaser(canvas)

    function measure() {
      const { left, top } = content.getBoundingClientRect()
      const width = content.clientWidth
      const height = content.clientHeight
      return { left, top, width, height }
    }

    function layout() {
      const { width, height } = measure()
      canvas.style.width = width + 'px'
      canvas.style.height = height + 'px'
      laser.resize({
        width,
        height,
        pixelRatio: window.devicePixelRatio || 1,
        strokeHeight: slide?.getBoundingClientRect().height || height,
      })
    }

    function move(events: readonly PointerEvent[]) {
      const bounds = measure()
      if (!bounds.width || !bounds.height) return
      for (const event of events)
        laser.add(toSlidePoint(event.clientX, event.clientY, bounds))
    }

    const input = bindPointerGesture(content, {
      start(event) {
        if (isEditorPointer(event)) return false
        const bounds = measure()
        if (!bounds.width || !bounds.height) return false
        const point = toSlidePoint(event.clientX, event.clientY, bounds)
        if (!isOnSlide(point)) return false
        content.focus({ preventScroll: true })
        layout()
        laser.begin(settingsRef.current, point)
        return true
      },
      move,
      finish(event) {
        if (event) move([event])
        laser.finish()
      },
      cancel: laser.cancelGesture,
    })

    function scrolled() {
      input.cancel()
      laser.clear()
    }

    function preventDrawClick(event: MouseEvent) {
      // A mouse or touch drawing gesture must not activate a control underneath.
      if (
        event.detail === 0 ||
        isEditorPointer(event) ||
        !isOnSlide(toSlidePoint(event.clientX, event.clientY, measure()))
      )
        return
      event.preventDefault()
      event.stopPropagation()
    }

    const observer =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(layout)
        : undefined
    observer?.observe(content)
    if (slide) observer?.observe(slide)
    // The slide can change visual scale without resizing its layout box.
    const slideObserver = new MutationObserver(layout)
    if (slide)
      slideObserver.observe(slide, {
        attributes: true,
        attributeFilter: ['style'],
      })
    window.addEventListener('resize', layout)
    content.addEventListener('scroll', scrolled)
    content.addEventListener('click', preventDrawClick, true)
    layout()
    return () => {
      observer?.disconnect()
      slideObserver.disconnect()
      window.removeEventListener('resize', layout)
      content.removeEventListener('scroll', scrolled)
      content.removeEventListener('click', preventDrawClick, true)
      input.destroy()
      laser.clear()
    }
  }, [contentRef, isFullscreen, slideCanvas])

  return (
    <canvas
      ref={canvasRef}
      className="ramis-panel-laser"
      aria-hidden="true"
      width={0}
      height={0}
    />
  )
}
