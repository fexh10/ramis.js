import type { Dispatch, RefObject, SetStateAction } from 'react'
import type {
  CarouselApi,
  CarouselInteraction,
} from './useCarouselVisibility.js'

interface CarouselSelection {
  index: number
  previous: boolean
  next: boolean
}

interface CarouselEventsOptions {
  api: NonNullable<CarouselApi>
  interaction: CarouselInteraction
  reconcile: () => void
  region: RefObject<HTMLDivElement | null>
  setPlaying: Dispatch<SetStateAction<boolean>>
  setSelection: Dispatch<SetStateAction<CarouselSelection>>
  observePlayback: boolean
}

export function subscribeCarouselEvents({
  api,
  interaction,
  reconcile,
  region,
  setPlaying,
  setSelection,
  observePlayback,
}: CarouselEventsOptions) {
  function sync() {
    if (!interaction.visible) return
    const index = api.selectedScrollSnap()
    interaction.index = index
    const currentSlide = api.slideNodes()[index]
    const focused = document.activeElement
    const focusedSlide = focused?.closest('.ramis-carousel-slide')
    const previous = api.canScrollPrev()
    const next = api.canScrollNext()
    if (
      (focusedSlide?.parentElement === api.containerNode() &&
        focusedSlide !== currentSlide) ||
      (focused?.closest('.ramis-carousel') === region.current &&
        ((!previous && focused?.matches('.ramis-carousel-previous')) ||
          (!next && focused?.matches('.ramis-carousel-next'))))
    )
      region.current?.focus({ preventScroll: true })
    setSelection((current) =>
      current.index === index &&
      current.previous === previous &&
      current.next === next
        ? current
        : { index, previous, next },
    )
  }
  function reinitialized() {
    interaction.dragging = false
    sync()
    setPlaying(!!api.plugins()?.autoplay?.isPlaying())
    reconcile()
  }
  function dragging() {
    interaction.dragging = true
    reconcile()
  }
  function released() {
    interaction.dragging = false
    reconcile()
  }
  function cancelDrag() {
    if (interaction.dragging) api.reInit()
  }
  const started = () => setPlaying(true)
  const stopped = () => setPlaying(false)
  // A newly attached viewport starts at zero. Restore the last visible snap.
  if (interaction.visible && api.selectedScrollSnap() !== interaction.index)
    api.reInit({ startIndex: interaction.index })
  // Stop before Embla snapshots its playback state on document visibility changes.
  document.addEventListener('visibilitychange', reconcile, true)
  window.addEventListener('blur', cancelDrag)
  api
    .on('select', sync)
    .on('reInit', reinitialized)
    .on('pointerDown', dragging)
    .on('pointerUp', released)
    .on('autoplay:play', started)
    .on('autoplay:stop', stopped)

  let observing = true
  const observer =
    observePlayback && typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([entry]) => {
          if (!observing || !interaction.visible) return
          interaction.intersecting =
            entry.isIntersecting &&
            entry.intersectionRect.width > 0 &&
            entry.intersectionRect.height > 0
          reconcile()
        })
      : undefined
  observer?.observe(api.rootNode())
  reinitialized()
  return () => {
    observing = false
    interaction.intersecting = false
    observer?.disconnect()
    document.removeEventListener('visibilitychange', reconcile, true)
    window.removeEventListener('blur', cancelDrag)
    api
      .off('select', sync)
      .off('reInit', reinitialized)
      .off('pointerDown', dragging)
      .off('pointerUp', released)
      .off('autoplay:play', started)
      .off('autoplay:stop', stopped)
    api.plugins()?.autoplay?.stop()
  }
}
