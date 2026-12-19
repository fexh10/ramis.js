import type useEmblaCarousel from 'embla-carousel-react'
import { useContext } from 'react'
import type { RefObject } from 'react'
import { PresentationContext } from '../context.js'
import { OverlayContext } from '../overlay.js'
import { TabsVisibilityContext } from '../tabs/visibility.js'
import { ToolsContext } from '../tools/context.js'

export type CarouselApi = ReturnType<typeof useEmblaCarousel>[1]

export interface CarouselInteraction {
  index: number
  hovered: boolean
  focused: boolean
  dragging: boolean
  intersecting: boolean
  visible: boolean
  toolActive: boolean
  permitted: boolean
  surface: symbol | null
}

// Some native effects start visible or hide their content after a step.
const hiddenFragment = [
  '.fragment.fade-out.visible',
  '.fragment:is(.current-visible, .fade-in-then-out):not(.current-fragment)',
  '.fragment:not(.visible, .custom, .grow, .shrink, .strike, .fade-out, .semi-fade-out, .highlight, .highlight-current, .highlight-red, .highlight-green, .highlight-blue, .highlight-current-red, .highlight-current-green, .highlight-current-blue)',
].join(',')

function isVisibleOnSlide(element: HTMLElement) {
  const slide = element.closest(
    '.ramis-canvas > section[data-ramis-slide].present',
  )
  const hidden = element.closest(hiddenFragment)
  return !!slide && !slide.contains(hidden)
}

export function useCarouselVisibility(surface: symbol | null) {
  const presentation = useContext(PresentationContext)
  const overlay = useContext(OverlayContext)
  const tools = useContext(ToolsContext)
  const tabVisible = useContext(TabsVisibilityContext)
  const activeSurface = overlay?.active?.token ?? null
  const toolActive =
    !!tools?.enabled &&
    (surface ? overlay?.panelTool === 'laser' : tools.activeTool !== 'pointer')

  return { presentation, activeSurface, toolActive, tabVisible }
}

interface CarouselVisibilityOptions extends ReturnType<
  typeof useCarouselVisibility
> {
  api: NonNullable<CarouselApi>
  current: CarouselInteraction
  reconcile: () => void
  region: RefObject<HTMLDivElement | null>
  playbackButton: RefObject<HTMLButtonElement | null>
  surface: symbol | null
  permitted: boolean
}

export function syncCarouselVisibility({
  api,
  current,
  reconcile,
  region,
  playbackButton,
  surface,
  permitted,
  presentation,
  activeSurface,
  toolActive,
  tabVisible,
}: CarouselVisibilityOptions) {
  const visible =
    tabVisible &&
    activeSurface === surface &&
    (!presentation ||
      (presentation.isReady &&
        (surface !== null || isVisibleOnSlide(api.rootNode()))))
  const moved = current.surface !== surface
  const resume = visible && (!current.visible || moved)
  const cancelDrag = current.dragging && (!visible || toolActive || moved)
  if (!visible || moved) {
    current.hovered = false
    current.focused = false
  }
  if (resume) {
    current.hovered =
      !!window.matchMedia?.('(any-hover: hover)').matches &&
      !!region.current?.matches(':hover') &&
      !playbackButton.current?.matches(':hover')
    current.focused =
      !!region.current?.contains(document.activeElement) &&
      !playbackButton.current?.contains(document.activeElement)
  }
  Object.assign(current, {
    visible,
    toolActive,
    permitted,
    surface,
  })
  // Hidden surfaces can have zero-width snaps. Restore the last visible item.
  if (resume || cancelDrag) api.reInit({ startIndex: current.index })
  reconcile()
}
