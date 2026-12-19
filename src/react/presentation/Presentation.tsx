import {
  usePresentationEngine,
  usePresentationEngineEffects,
} from './usePresentationEngine'
import { usePresentationControls } from './usePresentationControls'
import { useFullscreen } from './useFullscreen'
import { useSlideIndicators } from './useSlideIndicators'
import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react'
import type { ReactElement, ReactNode } from 'react'
import type { ParallaxBackground } from '../../core/background.js'
import type {
  AspectRatio,
  SlideNumber,
  Transition,
  TransitionSpeed,
} from '../../core/presentation.js'
import { PresentationContext } from '../context'
import {
  ActiveSlideContext,
  PresentationReadyContext,
  SlideFragmentContext,
} from '../slideActivity.js'
import { OverlayContext, useOverlayState } from '../overlay'
import { handleKey } from '../keyboard'
import { Toolbar } from '../Toolbar'
import { useTheme } from '../useTheme'
import { AnnotationSurface } from '../tools/AnnotationSurface'
import { ToolsToolbar } from '../tools/ToolsToolbar'
import { ToolsContext, usePresentationTools } from '../tools/context'
import type {
  PresentationTool,
  PresentationToolsOptions,
} from '../../tools/config.js'
import { AppearanceContext, resolveAppearance } from '../appearance.js'
import type { PresentationStyle, PresentationTheme } from '../appearance.js'

const undoAvailable = 1
const redoAvailable = 2
const clearAvailable = 4

export interface PresentationProps {
  children: ReactNode
  controls?: ReactNode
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

export function Presentation({
  children,
  controls,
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
}: PresentationProps): ReactElement {
  const root = useRef<HTMLDivElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const slideCanvas = useRef<HTMLDivElement>(null)
  const layoutAnnotations = useRef<(() => void) | null>(null)
  const toolsId = useId()
  const { fullscreen, setFullscreen, registerFullscreen, toggleFullscreen } =
    useFullscreen(root, viewport)
  const { engine, settings, state, setState, actions } = usePresentationEngine({
    slideNumber,
    progress,
    transition,
    transitionSpeed,
    backgroundTransition,
    parallaxBackground,
    preloadIframes,
    toggleFullscreen,
  })
  const appearance = useMemo(
    () => resolveAppearance({}, presentationTheme),
    [presentationTheme],
  )
  const slides = useMemo(
    () => state.slides.map(({ metadata }) => metadata),
    [state.slides],
  )
  const activeSlide = state.slides[state.currentIndex]
  const activeKey = state.isReady ? activeSlide?.key : undefined
  const slideActivity = useMemo(
    () =>
      activeKey === undefined
        ? null
        : { key: activeKey, fragmentRevision: state.fragmentRevision },
    [activeKey, state.fragmentRevision],
  )
  const activeElement = activeSlide?.element
  const isFullscreen = fullscreen.active
  const theme = useTheme()

  const toolState = usePresentationTools(slideCanvas, tools)
  const toolsAvailable = toolState.enabled && state.isReady && !!activeSlide
  const overlay = useOverlayState(
    root,
    activeElement,
    toolState.enabled && toolState.activeTool === 'laser',
    state.fragmentRevision,
  )
  const blockBackgroundInteraction =
    !!overlay.active ||
    (toolState.enabled && toolState.activeTool !== 'pointer')
  const annotationSlide = activeSlide?.key
  const { activeTool, setActiveTool, history } = toolState
  const getAnnotationAvailability = useCallback(() => {
    if (!toolsAvailable || annotationSlide === undefined) return 0
    const { canUndo, canRedo, strokes } = history.get(annotationSlide)
    // Subscribe to availability only, so additional strokes can leave the
    // presentation context unchanged.
    return (
      (canUndo ? undoAvailable : 0) |
      (canRedo ? redoAvailable : 0) |
      (strokes.length ? clearAvailable : 0)
    )
  }, [toolsAvailable, annotationSlide, history])
  const annotationAvailability = useSyncExternalStore(
    history.subscribe,
    getAnnotationAvailability,
    () => 0,
  )
  const toolActions = useMemo(
    () => ({
      selectTool(tool: PresentationTool) {
        if (toolsAvailable) setActiveTool(tool)
      },
      undoAnnotation: () =>
        toolsAvailable &&
        annotationSlide !== undefined &&
        history.undo(annotationSlide),
      redoAnnotation: () =>
        toolsAvailable &&
        annotationSlide !== undefined &&
        history.redo(annotationSlide),
      clearAnnotations: () =>
        toolsAvailable &&
        annotationSlide !== undefined &&
        history.clear(annotationSlide),
    }),
    [toolsAvailable, annotationSlide, history, setActiveTool],
  )

  const {
    mainVisible,
    toolsVisible,
    normalToolsOpened,
    toggleTools,
    closeTools,
    toggleNavigation,
  } = usePresentationControls({
    root,
    toolsId,
    fullscreen,
    setFullscreen,
    toolState,
    toolsAvailable,
    showToolbar,
  })

  usePresentationEngineEffects({
    root,
    viewport,
    layoutAnnotations,
    engineRef: engine,
    settingsRef: settings,
    setState,
    registerFullscreen,
    slideNumber,
    progress,
    transition,
    transitionSpeed,
    backgroundTransition,
    parallaxBackground,
    preloadIframes,
    aspectRatio,
    initialSlide,
    isFullscreen,
    showToolbar,
    blockBackgroundInteraction,
    isReady: state.isReady,
  })

  useSlideIndicators({
    viewport,
    activeElement,
    children,
    className,
    isFullscreen,
    presentationTheme,
    progress,
    slideNumber,
    currentIndex: state.currentIndex,
    isReady: state.isReady,
    style,
    resolvedTheme: theme.resolved,
  })

  const value = useMemo(
    () => ({
      ...actions,
      ...toolActions,
      toolsAvailable,
      activeTool,
      canUndo: Boolean(annotationAvailability & undoAvailable),
      canRedo: Boolean(annotationAvailability & redoAvailable),
      canClear: Boolean(annotationAvailability & clearAvailable),
      fragmentStep: state.fragmentStep,
      totalFragmentSteps: state.totalFragmentSteps,
      isReady: state.isReady,
      currentIndex: state.currentIndex,
      totalSlides: state.totalSlides,
      canPrevious: state.canPrevious,
      canNext: state.canNext,
      fragmentRevision: state.fragmentRevision,
      slides,
      currentSlide: slides[state.currentIndex],
      isFullscreen,
    }),
    [
      state,
      slides,
      isFullscreen,
      actions,
      toolActions,
      toolsAvailable,
      activeTool,
      annotationAvailability,
    ],
  )

  return (
    <PresentationContext.Provider value={value}>
      <div
        ref={root}
        tabIndex={0}
        aria-busy={!state.isReady}
        data-ramis-empty={!state.totalSlides || undefined}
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
            tools: toolsAvailable
              ? {
                  select: toolActions.selectTool,
                  toggle: () => toggleTools(true),
                  undo: toolActions.undoAnnotation,
                  redo: toolActions.redoAnnotation,
                }
              : undefined,
          })
        }
      >
        <OverlayContext.Provider value={overlay}>
          <ToolsContext.Provider value={toolState}>
            <div ref={viewport} className="ramis-viewport">
              <div ref={slideCanvas} className="ramis-canvas">
                <PresentationReadyContext.Provider value={state.isReady}>
                  <ActiveSlideContext.Provider value={slideActivity}>
                    <SlideFragmentContext.Provider value={null}>
                      <AppearanceContext.Provider value={appearance}>
                        {children}
                      </AppearanceContext.Provider>
                    </SlideFragmentContext.Provider>
                  </ActiveSlideContext.Provider>
                </PresentationReadyContext.Provider>
              </div>
              {toolState.enabled &&
                state.isReady &&
                activeElement &&
                annotationSlide !== undefined && (
                  <AnnotationSurface
                    root={root}
                    viewport={viewport}
                    slideCanvas={slideCanvas}
                    layoutRef={layoutAnnotations}
                    slide={annotationSlide}
                    slideElement={activeElement}
                    suspended={!!overlay.active}
                    fullscreen={isFullscreen}
                  />
                )}
            </div>
            {controls}
            {showToolbar && (!isFullscreen || !overlay.active) && (
              <Toolbar
                key={isFullscreen ? 'fullscreen' : 'embedded'}
                visible={mainVisible}
                blocked={!!overlay.active}
                theme={theme}
                tools={
                  toolsAvailable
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
              annotationSlide !== undefined &&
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
