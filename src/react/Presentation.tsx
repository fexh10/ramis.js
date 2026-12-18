import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { RevealAdapter } from '../adapters/RevealAdapter'
import type { ParallaxBackground } from '../core/background.js'
import type {
  AspectRatio,
  EngineSettings,
  EngineSnapshot,
  PresentationEngine,
  SlideMetadata,
  SlideNumber,
  Transition,
  TransitionSpeed,
} from '../core/presentation.js'
import { PresentationContext } from './context'
import { OverlayContext, useOverlayState } from './overlay'
import { handleKey } from './keyboard'
import { Toolbar } from './Toolbar'
import { useTheme } from './useTheme'
import { AnnotationSurface } from './tools/AnnotationSurface'
import { ToolsToolbar } from './tools/ToolsToolbar'
import { ToolsContext, usePresentationTools } from './tools/context'
import type { PresentationToolsOptions } from '../tools/config.js'
import { Slide } from './Slide'
import type { SlideProps } from './Slide'
import { SlideGroup } from './SlideGroup'
import { AppearanceContext, resolveAppearance } from './appearance.js'
import type { PresentationStyle, PresentationTheme } from './appearance.js'

export interface PresentationProps {
  children: ReactNode
  aspectRatio?: AspectRatio
  initialSlide?: number
  transition?: Transition
  transitionSpeed?: TransitionSpeed
  backgroundTransition?: Transition
  parallaxBackground?: ParallaxBackground
  preloadIframes?: boolean
  showToolbar?: boolean
  slideNumber?: SlideNumber
  progress?: boolean
  tools?: PresentationToolsOptions
  className?: string
  style?: PresentationStyle
  presentationTheme?: PresentationTheme
}

const indicatorProperties = [
  '--ramis-slide-number-color',
  '--ramis-slide-number-font-family',
  '--ramis-slide-number-font-size',
  '--ramis-slide-number-font-weight',
  '--ramis-slide-number-offset',
  '--ramis-slide-number-offset-x',
  '--ramis-slide-number-offset-y',
  '--ramis-progress-track-color',
  '--ramis-progress-height',
]

function metadata(children: ReactNode): SlideMetadata[] {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement<SlideProps>(child)) return []
    if (child.type === Fragment || child.type === SlideGroup)
      return metadata(child.props.children)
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
  transitionSpeed = 'default',
  backgroundTransition,
  parallaxBackground,
  preloadIframes,
  showToolbar = true,
  slideNumber = false,
  progress = false,
  tools,
  className = '',
  style,
  presentationTheme,
}: PresentationProps) {
  const root = useRef<HTMLDivElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const slideCanvas = useRef<HTMLDivElement>(null)
  const layoutAnnotations = useRef<(() => void) | null>(null)
  const toolsId = useId()
  const focusTools = useRef(false)
  const engine = useRef<PresentationEngine | null>(null)
  const settings = useRef<EngineSettings>({
    slideNumber,
    progress,
    transition,
    transitionSpeed,
    backgroundTransition,
    parallaxBackground,
    preloadIframes,
  })
  const slides = useMemo(() => metadata(children), [children])
  const appearance = useMemo(
    () => resolveAppearance({}, presentationTheme),
    [presentationTheme],
  )
  const [state, setState] = useState<EngineSnapshot>({
    isReady: false,
    currentIndex: 0,
    totalSlides: slides.length,
    canPrevious: false,
    canNext: false,
    fragmentRevision: 0,
  })
  const [fullscreen, setFullscreen] = useState({
    active: false,
    navigation: false,
    tools: false,
  })
  const [normalToolsOpened, setNormalToolsOpened] = useState(false)
  const isFullscreen = fullscreen.active
  const theme = useTheme()

  const toolState = usePresentationTools(slideCanvas, tools)
  const normalToolsVisible =
    !isFullscreen && toolState.enabled && toolState.normalExpanded
  const overlay = useOverlayState(
    root,
    state.currentIndex,
    toolState.enabled && toolState.activeTool === 'laser',
  )
  const mainVisible = showToolbar && (!isFullscreen || fullscreen.navigation)
  const toolsVisible = isFullscreen
    ? toolState.enabled && fullscreen.tools
    : normalToolsVisible
  const blockBackgroundInteraction =
    !!overlay.active ||
    (toolState.enabled && toolState.activeTool !== 'pointer')
  const slideId = slides[state.currentIndex]?.id
  const annotationSlide =
    slideId && slides.filter(({ id }) => id === slideId).length === 1
      ? slideId
      : state.currentIndex

  function restoreToolbarFocus() {
    if (
      !root.current
        ?.querySelector(':scope > .ramis-tools-panel')
        ?.contains(document.activeElement)
    )
      return
    const trigger = root.current?.querySelector<HTMLButtonElement>(
      ':scope > [data-ramis-controls]:not([aria-hidden="true"]) [aria-controls="' +
        toolsId +
        '"]',
    )
    const destination = trigger ?? root.current
    destination?.focus({ preventScroll: true })
  }

  function toggleTools(keyboard: boolean) {
    if (keyboard && !toolsVisible) focusTools.current = true
    if (toolsVisible) closeTools()
    else if (isFullscreen)
      setFullscreen((current) => ({ ...current, tools: true }))
    else {
      setNormalToolsOpened(true)
      toolState.setNormalExpanded(true)
    }
  }

  function closeTools() {
    restoreToolbarFocus()
    if (isFullscreen) setFullscreen((current) => ({ ...current, tools: false }))
    else toolState.setNormalExpanded(false)
  }

  function toggleNavigation() {
    if (
      mainVisible &&
      root.current?.querySelector(':scope > .ramis-toolbar :focus')
    )
      root.current.focus({ preventScroll: true })
    setFullscreen((current) => ({
      ...current,
      navigation: !current.navigation,
    }))
  }

  useLayoutEffect(() => {
    if (!toolsVisible || !focusTools.current) return
    focusTools.current = false
    root.current
      ?.querySelector<HTMLButtonElement>(
        ':scope > .ramis-tools-panel [aria-pressed="true"]',
      )
      ?.focus({ preventScroll: true })
  }, [toolsVisible])

  useEffect(() => {
    settings.current = {
      slideNumber,
      progress,
      transition,
      transitionSpeed,
      backgroundTransition,
      parallaxBackground,
      preloadIframes,
    }
    engine.current?.configure(settings.current)
  }, [
    slideNumber,
    progress,
    transition,
    transitionSpeed,
    backgroundTransition,
    parallaxBackground,
    preloadIframes,
  ])

  useEffect(() => {
    const element = root.current!
    const instance = new RevealAdapter()
    engine.current = instance
    const unsubscribe = instance.subscribe((nextState) => {
      if (element.querySelector('[inert] :focus'))
        element.focus({ preventScroll: true })
      setState(nextState)
    })
    const resize = () => {
      instance.layout()
      layoutAnnotations.current?.()
    }
    const observer =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(resize)
        : undefined
    observer?.observe(viewport.current!)
    function fullscreenChanged() {
      const active = document.fullscreenElement === element
      if (
        (active &&
          !element.querySelector(':scope > .ramis-overlay') &&
          !viewport.current?.contains(document.activeElement)) ||
        (!active &&
          element.hasAttribute('data-fullscreen') &&
          element.querySelector(':scope > [data-ramis-controls] :focus'))
      )
        element.focus({ preventScroll: true })
      setFullscreen((current) =>
        current.active === active
          ? current
          : { active, navigation: false, tools: false },
      )
    }
    document.addEventListener('fullscreenchange', fullscreenChanged)
    fullscreenChanged()
    void instance
      .initialize(viewport.current!, {
        aspectRatio,
        initialSlide,
        ...settings.current,
      })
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
  }, [aspectRatio, initialSlide, slides.length])

  useLayoutEffect(() => {
    engine.current?.layout()
    layoutAnnotations.current?.()
  }, [isFullscreen, showToolbar])

  useLayoutEffect(() => {
    engine.current?.setBackgroundInteraction(blockBackgroundInteraction)
  }, [blockBackgroundInteraction, state.isReady])

  useLayoutEffect(() => {
    const element = viewport.current
    if (!element || !state.isReady || (!slideNumber && !progress)) return
    const content = slideCanvas.current?.querySelector(
      ':scope > section.present > div',
    )
    if (!content) return
    const resolved = getComputedStyle(content)
    const inherited = getComputedStyle(element)
    const applied: string[] = []
    // Reveal places both indicators beside the canvas. Let their own CSS
    // declarations override the values inherited from the active slide.
    for (const property of indicatorProperties) {
      const value = resolved.getPropertyValue(property)
      if (!value || value === inherited.getPropertyValue(property)) continue
      element.style.setProperty(property, value)
      applied.push(property)
    }
    const indicator = element.querySelector<HTMLElement>(':scope > .progress')
    indicator?.style.setProperty(
      '--ramis-active-slide-accent',
      resolved.getPropertyValue('--ramis-accent-color'),
    )
    indicator?.style.setProperty(
      '--ramis-active-slide-progress-color',
      resolved.getPropertyValue('--ramis-progress-color'),
    )
    return () => {
      for (const property of applied) element.style.removeProperty(property)
      indicator?.style.removeProperty('--ramis-active-slide-accent')
      indicator?.style.removeProperty('--ramis-active-slide-progress-color')
    }
  }, [
    children,
    className,
    isFullscreen,
    presentationTheme,
    progress,
    slideNumber,
    state.currentIndex,
    state.isReady,
    style,
    theme.resolved,
  ])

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
        data-ramis-theme={theme.resolved}
        style={{ aspectRatio: aspectRatio.replace(':', ' / '), ...style }}
        className={`ramis-root ramis:isolate ${className}`.trim()}
        onClickCapture={(event) => {
          const button =
            event.target instanceof Element && event.target.closest('button')
          if (
            button &&
            button.closest('[data-ramis-controls]')?.parentElement ===
              event.currentTarget &&
            !event.currentTarget.contains(document.activeElement)
          )
            button.focus({ preventScroll: true })
        }}
        onKeyDown={(event) =>
          handleKey(event, value, {
            panel: overlay.active
              ? {
                  selectTool: toolState.enabled
                    ? overlay.setPanelTool
                    : undefined,
                }
              : undefined,
            toggleNavigation:
              isFullscreen && showToolbar ? toggleNavigation : undefined,
            tools: toolState.enabled
              ? {
                  select: toolState.setActiveTool,
                  toggle: () => toggleTools(true),
                  undo: () => toolState.history.undo(annotationSlide),
                  redo: () => toolState.history.redo(annotationSlide),
                }
              : undefined,
          })
        }
      >
        <OverlayContext.Provider value={overlay}>
          <ToolsContext.Provider value={toolState}>
            <div ref={viewport} className="ramis-viewport">
              <div ref={slideCanvas} className="ramis-canvas">
                <AppearanceContext.Provider value={appearance}>
                  {children}
                </AppearanceContext.Provider>
              </div>
              {toolState.enabled && state.isReady && (
                <AnnotationSurface
                  root={root}
                  viewport={viewport}
                  slideCanvas={slideCanvas}
                  layoutRef={layoutAnnotations}
                  slide={annotationSlide}
                  slideIndex={state.currentIndex}
                  suspended={!!overlay.active}
                  fullscreen={isFullscreen}
                />
              )}
            </div>
            {showToolbar && (!isFullscreen || !overlay.active) && (
              <Toolbar
                key={isFullscreen ? 'fullscreen' : 'embedded'}
                visible={mainVisible}
                blocked={!!overlay.active}
                theme={theme}
                tools={
                  toolState.enabled
                    ? {
                        id: toolsId,
                        expanded: toolsVisible,
                        toggle: () => toggleTools(false),
                        close: closeTools,
                      }
                    : undefined
                }
              />
            )}
            {toolState.enabled &&
              (isFullscreen ? !overlay.active : normalToolsOpened) && (
                <ToolsToolbar
                  id={toolsId}
                  slide={annotationSlide}
                  visible={toolsVisible}
                  blocked={!!overlay.active}
                  fullscreen={isFullscreen}
                  close={closeTools}
                />
              )}
          </ToolsContext.Provider>
        </OverlayContext.Provider>
      </div>
    </PresentationContext.Provider>
  )
}
