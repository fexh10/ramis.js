import type useEmblaCarousel from 'embla-carousel-react'
import { useContext } from 'react'
import type { RefObject } from 'react'
import { OverlayContext } from '../overlay.js'
import {
  PresentationReadyContext,
  SlideFragmentContext,
} from '../slideActivity.js'
import { TabsVisibilityContext } from '../tabs/visibility.js'
import { ToolsContext } from '../tools/context.js'
import { hiddenFragment } from '../visibility.js'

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

function isVisibleOnSlide(element: HTMLElement) {
  const slide = element.closest(
    '.ramis-canvas > section[data-ramis-slide].present',
  )
  const hidden = element.closest(hiddenFragment)
  return !!slide && !slide.contains(hidden)
}

export function useCarouselVisibility(surface: symbol | null) {
  const ready = useContext(PresentationReadyContext)
  const slideFragment = useContext(SlideFragmentContext)
  const overlay = useContext(OverlayContext)
  const tools = useContext(ToolsContext)
  const tabVisible = useContext(TabsVisibilityContext)
  const activeSurface = overlay?.active?.token ?? null
  const toolActive =
    !!tools?.enabled &&
    (surface ? overlay?.panelTool === 'laser' : tools.activeTool !== 'pointer')

  return { ready, slideFragment, activeSurface, toolActive, tabVisible }
}

interface CarouselVisibilityOptions extends ReturnType<
  typeof useCarouselVisibility
> {
  api: CarouselApi
  current: CarouselInteraction
  reconcile: () => void
  viewport: HTMLElement | null
  region: RefObject<HTMLDivElement | null>
  playbackButton: RefObject<HTMLButtonElement | null>
  surface: symbol | null
  permitted: boolean
}

export function syncCarouselVisibility({
  api,
  current,
  reconcile,
  viewport,
  region,
  playbackButton,
  surface,
  permitted,
  ready,
  slideFragment,
  activeSurface,
  toolActive,
  tabVisible,
}: CarouselVisibilityOptions) {
  const visible =
    !!viewport &&
    tabVisible &&
    activeSurface === surface &&
    (ready === null ||
      (ready &&
        (surface !== null ||
          (slideFragment !== null && isVisibleOnSlide(viewport)))))
  const moved = current.surface !== surface
  const resume = visible && (!current.visible || moved)
  const cancelDrag = current.dragging && toolActive
  if (!visible || moved) {
    current.hovered = false
    current.focused = false
  }
  if (!visible) {
    current.dragging = false
    current.intersecting = false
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
  if (visible && (moved || cancelDrag))
    api?.reInit({ startIndex: current.index })
  reconcile()
  return visible
}
