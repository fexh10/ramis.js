import { useIsomorphicLayoutEffect } from '../useIsomorphicLayoutEffect.js'
import useEmblaCarousel from 'embla-carousel-react'
import { useCallback, useRef, useState } from 'react'
import type { RefObject } from 'react'
import {
  useCarouselAutoplay,
  useCarouselPlayback,
} from './useCarouselAutoplay.js'
import { subscribeCarouselEvents } from './carouselEvents.js'
import { useCarouselResize } from './useCarouselResize.js'
import {
  syncCarouselVisibility,
  useCarouselVisibility,
} from './useCarouselVisibility.js'
import type { CarouselInteraction } from './useCarouselVisibility.js'

const interactiveContent =
  'a[href],button,input,textarea,select,summary,video,audio,[tabindex],[contenteditable]:not([contenteditable="false"]),[role="button"],[role="link"],[role="slider"],[role="menu"],[role="tablist"],[role="listbox"],[role="combobox"],[role="grid"],[role="tree"]'

interface CarouselOptions {
  region: RefObject<HTMLDivElement | null>
  playbackButton: RefObject<HTMLButtonElement | null>
  count: number
  autoplay: boolean
  interval: number
  loop: boolean
  draggable: boolean
  surface: symbol | null
}

export function useCarousel({
  region,
  playbackButton,
  count,
  autoplay,
  interval,
  loop,
  draggable,
  surface,
}: CarouselOptions) {
  const { ready, slideFragment, activeSurface, toolActive, tabVisible } =
    useCarouselVisibility(surface)
  const viewport = useRef<HTMLDivElement>(null)
  const [selection, setSelection] = useState({
    index: 0,
    previous: false,
    next: false,
  })
  const interaction = useRef<CarouselInteraction>({
    index: 0,
    hovered: false,
    focused: false,
    dragging: false,
    intersecting: false,
    visible: false,
    toolActive: false,
    permitted: false,
    surface,
  })

  const watchDrag = useCallback(
    (_api: unknown, event: MouseEvent | TouchEvent) => {
      const current = interaction.current
      if (
        !current.visible ||
        current.toolActive ||
        !(event.target instanceof Element)
      )
        return false
      if (event.target.closest('.ramis-carousel') !== region.current)
        return false
      const item = event.target.closest('.ramis-carousel-slide')
      const control = event.target.closest(interactiveContent)
      return !control || control === item || !item?.contains(control)
    },
    [region],
  )
  const isVisible = useCallback(() => interaction.current.visible, [])
  const resize = useCarouselResize(isVisible)
  const {
    plugins,
    reducedMotion,
    setReducedMotion,
    permitted,
    playing,
    setPlaying,
    setPreference,
  } = useCarouselAutoplay({ autoplay, count, interval, loop })
  const [attachViewport, api] = useEmblaCarousel(
    {
      active: typeof IntersectionObserver === 'function',
      loop,
      watchDrag: draggable && count > 1 && watchDrag,
      watchFocus: false,
      // Embla 8.6 can observe targets in a queued frame after teardown.
      watchResize: false,
    },
    [resize, ...plugins],
  )
  const reconcile = useCarouselPlayback(
    api,
    interaction,
    loop,
    setReducedMotion,
  )
  const observePlayback = autoplay && count > 1
  // Register Embla listeners before a surface move can reinitialize it.
  useIsomorphicLayoutEffect(() => {
    if (!api) return
    return subscribeCarouselEvents({
      api,
      interaction: interaction.current,
      reconcile,
      region,
      setPlaying,
      setSelection,
      observePlayback,
    })
  }, [api, observePlayback, reconcile, region, setPlaying])

  useIsomorphicLayoutEffect(() => {
    const node = viewport.current
    const wasVisible = interaction.current.visible
    const visible = syncCarouselVisibility({
      api,
      current: interaction.current,
      reconcile,
      viewport: node,
      region,
      playbackButton,
      surface,
      permitted: autoplay && permitted,
      ready,
      slideFragment,
      activeSurface,
      toolActive,
      tabVisible,
    })
    // Keep React content mounted while releasing Embla's observers and listeners.
    if (visible !== wasVisible) attachViewport(visible ? node : null)
  }, [
    api,
    count,
    attachViewport,
    activeSurface,
    surface,
    ready,
    slideFragment,
    toolActive,
    tabVisible,
    autoplay,
    permitted,
    reconcile,
    region,
    playbackButton,
  ])

  function navigate(destination: 'previous' | 'next' | number) {
    if (!api || !interaction.current.visible || interaction.current.toolActive)
      return
    if (destination === 'previous' && !api.canScrollPrev()) return
    if (destination === 'next' && !api.canScrollNext()) return
    if (
      typeof destination === 'number' &&
      destination === api.selectedScrollSnap()
    )
      return
    api.plugins()?.autoplay?.stop()
    if (destination === 'previous') api.scrollPrev(reducedMotion)
    else if (destination === 'next') api.scrollNext(reducedMotion)
    else api.scrollTo(destination, reducedMotion)
    reconcile()
  }

  const atEnd = !loop && count > 1 && selection.index === count - 1
  const willResume = permitted && !atEnd

  function togglePlayback() {
    if (toolActive) return
    if (api?.plugins()?.autoplay?.isPlaying()) {
      setPreference('pause')
      return
    }
    if (atEnd) navigate(0)
    setPreference('play')
  }

  function suspend(reason: 'hovered' | 'focused', value: boolean) {
    interaction.current[reason] = value
    reconcile()
  }

  return {
    viewport,
    selection,
    playing,
    willResume,
    toolActive,
    navigate,
    togglePlayback,
    suspend,
  }
}
