import type { RevealApi } from 'reveal.js'

export function stopBackgroundVideos(deck: RevealApi | undefined) {
  // Reveal removes all background nodes during sync and destroy. Stop any playing
  // video before detaching its element. Reveal owns playback when navigating.
  deck
    ?.getBackgroundsElement()
    ?.querySelectorAll('video')
    .forEach((video) => {
      if (!video.paused) video.pause()
    })
}

export function updateBackgroundInteraction(
  deck: RevealApi | undefined,
  backgroundInteractionBlocked: boolean,
) {
  const activeSlide = deck?.getCurrentSlide()
  const interactive =
    activeSlide?.hasAttribute('data-background-interactive') &&
    !backgroundInteractionBlocked &&
    deck?.getSlideBackground(activeSlide)
  deck
    ?.getBackgroundsElement()
    ?.querySelectorAll('iframe')
    .forEach((frame) => {
      const enabled = !!(interactive && interactive.contains(frame))
      if (!enabled && document.activeElement === frame)
        deck
          .getRevealElement()
          ?.closest<HTMLElement>('.ramis-root')
          ?.focus({ preventScroll: true })
      frame.toggleAttribute('inert', !enabled)
      frame.tabIndex = enabled ? 0 : -1
      if (enabled)
        frame.title =
          activeSlide?.getAttribute('aria-label') || 'Slide background'
    })
}
