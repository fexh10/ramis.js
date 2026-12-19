import type { RevealApi } from 'reveal.js'
import type { RevealSlides } from './revealSlides'

export class RevealProgress {
  private progress?: HTMLElement
  private interactive = false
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
    this.progress?.addEventListener('keydown', this.handleKey)
  }

  update(currentIndex: number, totalSlides: number, available: boolean) {
    const progress = this.progress
    if (!progress) return
    this.interactive = available && totalSlides > 1
    if (!this.interactive && progress.ownerDocument.activeElement === progress)
      progress.closest<HTMLElement>('.ramis-root')?.focus({
        preventScroll: true,
      })

    const position = currentIndex + 1
    const attributes = {
      role: 'slider',
      tabindex: '0',
      'aria-label': 'Slide progress',
      'aria-valuemin': '1',
      'aria-valuemax': String(totalSlides),
      'aria-valuenow': String(position),
      'aria-valuetext': `Slide ${position} of ${totalSlides}`,
    }
    if (this.interactive) progress.removeAttribute('aria-hidden')
    else progress.setAttribute('aria-hidden', 'true')
    for (const [name, value] of Object.entries(attributes)) {
      if (!this.interactive) progress.removeAttribute(name)
      else if (progress.getAttribute(name) !== value)
        progress.setAttribute(name, value)
    }
  }

  private handleKey = (event: KeyboardEvent) => {
    if (
      !this.interactive ||
      event.defaultPrevented ||
      event.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      ![
        'ArrowLeft',
        'ArrowDown',
        'ArrowRight',
        'ArrowUp',
        'Home',
        'End',
      ].includes(event.key)
    )
      return

    event.preventDefault()
    event.stopPropagation()
    this.flushContent()
    if (!this.interactive) return

    const currentIndex = this.deck.getIndices().h
    const lastIndex = this.slides.slides.length - 1
    let destination: number
    switch (event.key) {
      case 'Home':
        destination = 0
        break
      case 'End':
        destination = lastIndex
        break
      case 'ArrowLeft':
      case 'ArrowDown':
        destination = Math.max(0, currentIndex - 1)
        break
      default:
        destination = Math.min(lastIndex, currentIndex + 1)
    }
    if (destination !== currentIndex)
      this.slides.withSlideQueries(() => this.deck.slide(destination))
  }

  private normalizeProgressClick = (event: MouseEvent) => {
    const viewport = this.deck.getRevealElement()
    const progress = this.progress
    if (!viewport || !progress || !event.bubbles) return
    this.flushContent()
    event.preventDefault()
    event.stopImmediatePropagation()
    if (!this.interactive) return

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
    this.progress?.removeEventListener('keydown', this.handleKey)
    this.progress = undefined
  }
}
