import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { RevealAdapter } from '../adapters/RevealAdapter'
import type {
  AspectRatio,
  EngineState,
  PresentationEngine,
  SlideMetadata,
  Transition,
} from '../core/presentation'
import { PresentationContext } from './context'
import { OverlayContext, useOverlayState } from './overlay'
import { handleKey } from './keyboard'
import { Toolbar } from './Toolbar'
import { Slide } from './Slide'
import type { SlideProps } from './Slide'

export interface PresentationProps {
  children: ReactNode
  aspectRatio?: AspectRatio
  initialSlide?: number
  transition?: Transition
  showToolbar?: boolean
  className?: string
}

function metadata(children: ReactNode): SlideMetadata[] {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement<SlideProps>(child)) return []
    if (child.type === Fragment) return metadata(child.props.children)
    if (child.type !== Slide) return []
    const { id, title } = child.props
    return [{ id, title }]
  })
}

export function Presentation({
  children,
  aspectRatio = '16:9',
  initialSlide = 0,
  transition = 'none',
  showToolbar = true,
  className = '',
}: PresentationProps) {
  const root = useRef<HTMLDivElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const engine = useRef<PresentationEngine | null>(null)
  const slides = useMemo(() => metadata(children), [children])
  const [state, setState] = useState<EngineState>({
    isReady: false,
    currentIndex: 0,
    totalSlides: slides.length,
  })
  const [isFullscreen, setFullscreen] = useState(false)

  const overlay = useOverlayState(
    root,
    state.currentIndex,
    showToolbar && !isFullscreen,
  )

  useEffect(() => {
    const element = root.current!
    const instance = new RevealAdapter()
    engine.current = instance
    const unsubscribe = instance.subscribe((nextState) => {
      if (element.querySelector('[inert] :focus'))
        element.focus({ preventScroll: true })
      setState((previous) =>
        previous.isReady === nextState.isReady &&
        previous.currentIndex === nextState.currentIndex &&
        previous.totalSlides === nextState.totalSlides
          ? previous
          : nextState,
      )
    })
    const resize = () => instance.layout()
    const observer =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(resize)
        : undefined
    observer?.observe(viewport.current!)
    function fullscreenChanged() {
      const active = document.fullscreenElement === element
      if (
        active &&
        !element.querySelector(':scope > .ramis-overlay') &&
        !viewport.current?.contains(document.activeElement)
      )
        element.focus({ preventScroll: true })
      setFullscreen(active)
    }
    document.addEventListener('fullscreenchange', fullscreenChanged)
    fullscreenChanged()
    void instance
      .initialize(viewport.current!, { aspectRatio, initialSlide, transition })
      .catch((error) => {
        if (engine.current === instance)
          console.error('Ramis.js initialization failed', error)
      })
    return () => {
      engine.current = null
      document.removeEventListener('fullscreenchange', fullscreenChanged)
      observer?.disconnect()
      unsubscribe()
      instance.destroy()
    }
  }, [aspectRatio, initialSlide, transition, slides.length])

  useLayoutEffect(() => {
    engine.current?.layout()
  }, [isFullscreen, showToolbar])

  const toggleFullscreen = useCallback(async () => {
    const element = root.current
    if (!element) return
    try {
      if (document.fullscreenElement === element)
        await document.exitFullscreen?.()
      else if (!document.fullscreenElement) await element.requestFullscreen?.()
    } catch {
      // Browsers may deny fullscreen. Only fullscreenchange updates state.
    }
  }, [])

  const actions = useMemo(
    () => ({
      next: () => engine.current?.next(),
      previous: () => engine.current?.previous(),
      goTo: (index: number) => engine.current?.goTo(index),
      toggleFullscreen,
    }),
    [toggleFullscreen],
  )
  const value = useMemo(
    () => ({
      ...actions,
      ...state,
      slides,
      currentSlide: slides[state.currentIndex],
      isFullscreen,
      canPrevious: state.isReady && state.currentIndex > 0,
      canNext: state.isReady && state.currentIndex < state.totalSlides - 1,
    }),
    [state, slides, isFullscreen, actions],
  )

  return (
    <PresentationContext.Provider value={value}>
      <div
        ref={root}
        tabIndex={0}
        aria-busy={!state.isReady}
        data-fullscreen={isFullscreen || undefined}
        style={{ aspectRatio: aspectRatio.replace(':', ' / ') }}
        className={`ramis-root ramis:isolate ${className}`.trim()}
        onKeyDown={(event) => handleKey(event, value, !!overlay.active)}
      >
        <OverlayContext.Provider value={overlay}>
          <div ref={viewport} className="ramis-viewport">
            <div className="ramis-canvas">{children}</div>
          </div>
          {showToolbar && !isFullscreen && <Toolbar />}
        </OverlayContext.Provider>
      </div>
    </PresentationContext.Provider>
  )
}
