import { useIsomorphicLayoutEffect } from '../useIsomorphicLayoutEffect.js'
import { useRef } from 'react'
import type { RefObject } from 'react'
import { createAnnotationSurface } from '../../tools/surface'
import type { AnnotationSlide } from '../../tools/history'
import { useTools } from './context'

export function AnnotationSurface({
  root,
  viewport,
  slideCanvas,
  layoutRef,
  slide,
  slideElement,
  suspended,
  fullscreen,
}: {
  root: RefObject<HTMLDivElement | null>
  viewport: RefObject<HTMLDivElement | null>
  slideCanvas: RefObject<HTMLDivElement | null>
  layoutRef: RefObject<(() => void) | null>
  slide: AnnotationSlide
  slideElement: HTMLElement
  suspended: boolean
  fullscreen: boolean
}) {
  const { activeTool, pen, highlighter, eraserSize, laser, history } =
    useTools()
  const surface = useRef<HTMLDivElement>(null)
  const annotations = useRef<HTMLCanvasElement>(null)
  const preview = useRef<HTMLCanvasElement>(null)
  const effects = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<ReturnType<typeof createAnnotationSurface> | null>(
    null,
  )

  useIsomorphicLayoutEffect(() => {
    const instance = createAnnotationSurface(
      surface.current!,
      slideCanvas.current!,
      viewport.current!,
      root.current!,
      {
        annotations: annotations.current!,
        preview: preview.current!,
        effects: effects.current!,
      },
      history,
    )
    renderer.current = instance
    layoutRef.current = instance.layout
    return () => {
      instance.destroy()
      renderer.current = null
      layoutRef.current = null
    }
  }, [root, viewport, slideCanvas, layoutRef, history])

  useIsomorphicLayoutEffect(() => {
    renderer.current?.update({
      slide,
      slideElement,
      tool: activeTool,
      suspended,
      fullscreen,
      pen,
      highlighter,
      eraserSize,
      laser,
    })
  }, [
    slide,
    slideElement,
    activeTool,
    suspended,
    fullscreen,
    pen,
    highlighter,
    eraserSize,
    laser,
  ])

  return (
    <div
      ref={surface}
      aria-hidden="true"
      className="ramis-annotation-surface"
      data-tool={suspended ? 'pointer' : activeTool}
    >
      <canvas ref={annotations} width={0} height={0} />
      <canvas ref={preview} width={0} height={0} />
      <canvas ref={effects} width={0} height={0} />
    </div>
  )
}
