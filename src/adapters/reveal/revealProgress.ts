import type { RevealApi } from 'reveal.js'
import type { RevealSlides } from './revealSlides'

export class RevealProgress {
  private progress?: HTMLElement
  private deck: RevealApi
  private slides: RevealSlides
  private flushContent: () => void

  constructor(deck: RevealApi, slides: RevealSlides, flushContent: () => void) {
    this.deck = deck
    this.slides = slides
    this.flushContent = flushContent
    this.progress =
      deck
        .getRevealElement()
        ?.querySelector<HTMLElement>(':scope > .progress') ?? undefined
    this.progress?.addEventListener('click', this.normalizeProgressClick, true)
  }

  private normalizeProgressClick = (event: MouseEvent) => {
    const viewport = this.deck.getRevealElement()
    const progress = this.progress
    if (!viewport || !progress || !event.bubbles) return
    this.flushContent()
    const { left, width } = progress.getBoundingClientRect()
    const layoutWidth = viewport.offsetWidth

    // Reveal expects the click as a fraction of the full deck width.
    const clientX =
      width && layoutWidth
        ? Math.min(
            layoutWidth - 1,
            Math.max(0, ((event.clientX - left) * layoutWidth) / width),
          )
        : event.clientX

    // Replay only at the native controller so it still chooses the target slide.
    event.preventDefault()
    event.stopImmediatePropagation()
    if (this.slides.slides.length)
      this.slides.withSlideQueries(() =>
        progress.dispatchEvent(
          new MouseEvent('click', { clientX, cancelable: true }),
        ),
      )
  }

  destroy() {
    this.progress?.removeEventListener(
      'click',
      this.normalizeProgressClick,
      true,
    )
    this.progress = undefined
  }
}
