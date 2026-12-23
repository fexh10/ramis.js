import type { RamisPlugin, RamisPluginError } from '../../core/plugins.js'
import {
  MarkdownStatusContext,
  PluginInstancesContext,
  SlideContentPluginsContext,
} from '../pluginContext'
import { usePresentationPlugins } from './usePresentationPlugins'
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
import { handleKey, resolveKeyboardShortcuts } from '../keyboard'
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
import type { PresentationTypography, SlideDefaults } from '../slideStyling.js'

const undoAvailable = 1
const redoAvailable = 2
const clearAvailable = 4

type ShortcutBinding = string | readonly string[] | false

/**
 * Bind an action to one key, a list of alternatives, or false to disable it.
 * Bindings accept a printable character other than whitespace or "+", an
 * arrow or navigation key (e.g. PageDown), or a function key. Keys are
 * case-insensitive. Custom chords match Ctrl (or Control), Alt, Meta and
 * Shift exactly as listed, separated by "+". Omitted actions keep defaults.
 *
 * Invalid and reserved alternatives are ignored. A supplied action with no
 * valid, available alternatives has no shortcut. Defaults for omitted
 * actions claim their keys first. Remaining collisions go to the first
 * action in the order below.
 */
export interface PresentationKeyboardShortcuts {
  previous?: ShortcutBinding
  next?: ShortcutBinding
  first?: ShortcutBinding
  last?: ShortcutBinding
  toggleFullscreen?: ShortcutBinding
  toggleNavigation?: ShortcutBinding
  toggleTools?: ShortcutBinding
  pointer?: ShortcutBinding
  laser?: ShortcutBinding
  pen?: ShortcutBinding
  highlighter?: ShortcutBinding
  eraser?: ShortcutBinding
  undoAnnotation?: ShortcutBinding
  redoAnnotation?: ShortcutBinding
}

export interface PresentationProps {
  children: ReactNode
  controls?: ReactNode
  plugins?: readonly RamisPlugin[]
  onPluginError?: (failure: RamisPluginError) => void
  aspectRatio?: AspectRatio
  fullPage?: boolean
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
  keyboardShortcuts?: PresentationKeyboardShortcuts | false
  className?: string
  style?: PresentationStyle
  presentationTheme?: PresentationTheme
  slideDefaults?: SlideDefaults
  typography?: PresentationTypography
}

export function Presentation({
  children,
  controls,
  plugins,
  onPluginError,
  aspectRatio = '16:9',
  fullPage = false,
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
  keyboardShortcuts,
  className = '',
  style,
  presentationTheme,
  slideDefaults,
  typography,
}: PresentationProps): ReactElement {
  const root = useRef<HTMLDivElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const slideCanvas = useRef<HTMLDivElement>(null)
  const layoutAnnotations = useRef<(() => void) | null>(null)
  const toolsId = useId()
  const shortcuts = useMemo(
    () => resolveKeyboardShortcuts(keyboardShortcuts),
    [keyboardShortcuts],
  )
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
  const appearance = useMemo(() => {
    const { style: themeStyle, ...theme } = resolveAppearance(
      {},
      presentationTheme,
    )
    const themed = {
      ...theme,
      themeStyle,
      slideDefaults,
      typography,
    }
    return slideDefaults?.background === undefined
      ? themed
      : resolveAppearance(themed, { background: slideDefaults.background })
  }, [presentationTheme, slideDefaults, typography])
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
  const hasCustomControls = controls != null && typeof controls !== 'boolean'
  const overlay = useOverlayState(
    root,
    activeElement,
    toolState.enabled && toolState.activeTool === 'laser',
    state.fragmentRevision,
    hasCustomControls,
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
    fullPage,
    showToolbar,
    blockBackgroundInteraction,
    isReady: state.isReady,
  })

  const {
    instances: pluginInstances,
    markdownStatus,
    transformsSlideContent,
  } = usePresentationPlugins(plugins, onPluginError, engine, layoutAnnotations)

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

  const presentation = (
    <PresentationContext.Provider value={value}>
      <div
        ref={root}
        tabIndex={0}
        aria-busy={!state.isReady}
        data-ramis-empty={!state.totalSlides || undefined}
        data-fullscreen={isFullscreen || undefined}
        data-ramis-full-page={fullPage || undefined}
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
        onKeyDown={
          shortcuts.bindings.size
            ? (event) =>
                handleKey(event, value, shortcuts.bindings, {
                  panel: overlay.active
                    ? {
                        selectTool: toolState.enabled
                          ? overlay.setPanelTool
                          : undefined,
                      }
                    : undefined,
                  toggleNavigation:
                    isFullscreen && showToolbar ? toggleNavigation : undefined,
                  toggleTools: () => toggleTools(true),
                })
            : undefined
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
            {hasCustomControls && (
              <div data-ramis-custom-controls="">{controls}</div>
            )}
            {showToolbar && (!isFullscreen || !overlay.active) && (
              <Toolbar
                key={isFullscreen ? 'fullscreen' : 'embedded'}
                visible={mainVisible}
                blocked={!!overlay.active}
                theme={theme}
                shortcutHints={shortcuts.hints}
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
                  shortcutHints={shortcuts.hints}
                />
              )}
          </ToolsContext.Provider>
        </OverlayContext.Provider>
      </div>
    </PresentationContext.Provider>
  )
  return (
    <PluginInstancesContext.Provider value={pluginInstances}>
      <MarkdownStatusContext.Provider value={markdownStatus}>
        <SlideContentPluginsContext.Provider value={transformsSlideContent}>
          {presentation}
        </SlideContentPluginsContext.Provider>
      </MarkdownStatusContext.Provider>
    </PluginInstancesContext.Provider>
  )
}
