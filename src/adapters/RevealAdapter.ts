import type { RevealApi, RevealConfig } from 'reveal.js'
import { resolveDimensions } from '../core/presentation'
import type {
  EngineConfig,
  EngineDisplayConfig,
  EngineState,
  PresentationEngine,
} from '../core/presentation'

export class RevealAdapter implements PresentationEngine {
  private deck?: RevealApi
  private disposed = false
  private display: Pick<RevealConfig, 'slideNumber' | 'progress'> = {}
  private progressElement?: HTMLElement
  private state: EngineState = {
    currentIndex: 0,
    totalSlides: 0,
    isReady: false,
  }
  private listeners = new Set<(state: EngineState) => void>()

  async initialize(viewport: HTMLElement, config: EngineConfig) {
    if (this.disposed || this.deck) return
    this.configureDisplay(config)
    const canvas = viewport.firstElementChild
    const totalSlides = canvas?.childElementCount ?? 0
    this.publish({ isReady: false, currentIndex: 0, totalSlides })
    if (!canvas || !totalSlides) return
    const { default: Reveal } = await import('reveal.js')
    if (this.disposed || this.deck) return

    canvas.classList.add('slides')
    const options: RevealConfig = {
      ...resolveDimensions(config.aspectRatio),
      transition: config.transition,
      backgroundTransition: 'none',
      embedded: true,
      margin: 0,
      minScale: 0.01,
      maxScale: 100,
      center: false,
      navigationMode: 'linear',
      fragments: false,
      controls: false,
      ...this.display,
      showSlideNumber: 'all',
      keyboard: false,
      touch: false,
      overview: false,
      jumpToSlide: false,
      hash: false,
      history: false,
      respondToHashChanges: false,
      postMessage: false,
      focusBodyOnPageVisibilityChange: false,
      hideInactiveCursor: false,
      scrollActivationWidth: 0,
    }
    const deck = new Reveal(viewport, options)
    this.deck = deck
    const ready = deck.initialize()
    // Reveal merges URL parameters during initialize, before its async startup.
    deck.configure(options)
    await ready
    if (this.disposed) return

    // Reveal renders a hash link, but Ramis keeps hash navigation disabled.
    viewport.querySelector(':scope > .slide-number')?.setAttribute('inert', '')
    this.progressElement =
      viewport.querySelector<HTMLElement>(':scope > .progress') ?? undefined
    this.progressElement?.addEventListener(
      'click',
      this.normalizeProgressClick,
      true,
    )

    const last = deck.getTotalSlides() - 1
    const initial = Number.isInteger(config.initialSlide)
      ? config.initialSlide
      : 0
    deck.slide(Math.max(0, Math.min(initial, last)))
    deck.on('slidechanged', this.sync)
    this.sync()
  }

  configureDisplay({ slideNumber, progress }: EngineDisplayConfig) {
    const format = slideNumber === true ? 'c' : slideNumber
    if (
      this.display.slideNumber === format &&
      this.display.progress === progress
    )
      return
    this.display = { slideNumber: format, progress }
    this.deck?.configure(this.display)
  }

  private normalizeProgressClick = (event: MouseEvent) => {
    const viewport = this.deck?.getRevealElement()
    const progress = this.progressElement
    if (!viewport || !progress || !event.bubbles) return
    const { left, width } = progress.getBoundingClientRect()
    const layoutWidth = viewport.offsetWidth
    if (!width || !layoutWidth) return

    // Reveal expects the click as a fraction of the full deck width.
    const clientX = Math.min(
      layoutWidth - 1,
      Math.max(0, ((event.clientX - left) * layoutWidth) / width),
    )
    if (clientX === event.clientX) return

    // Replay only at the native controller so it still chooses the target slide.
    event.preventDefault()
    event.stopImmediatePropagation()
    progress.dispatchEvent(
      new MouseEvent('click', { clientX, cancelable: true }),
    )
  }

  private sync = () => {
    if (!this.deck) return
    this.publish({
      currentIndex: this.deck.getIndices().h,
      totalSlides: this.deck.getTotalSlides(),
      isReady: true,
    })
  }

  private publish(state: EngineState) {
    this.state = state
    this.listeners.forEach((listener) => listener(this.state))
  }

  getState() {
    return this.state
  }

  subscribe(listener: (state: EngineState) => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  next() {
    this.goTo(this.state.currentIndex + 1)
  }
  previous() {
    this.goTo(this.state.currentIndex - 1)
  }
  goTo(index: number) {
    const { isReady, currentIndex, totalSlides } = this.state
    if (
      isReady &&
      Number.isInteger(index) &&
      index >= 0 &&
      index < totalSlides &&
      index !== currentIndex
    )
      this.deck?.slide(index)
  }
  layout() {
    if (this.state.isReady) this.deck?.layout()
  }

  destroy() {
    this.disposed = true
    this.listeners.clear()
    this.progressElement?.removeEventListener(
      'click',
      this.normalizeProgressClick,
      true,
    )
    this.progressElement = undefined
    this.deck?.off('slidechanged', this.sync)
    if (this.deck) {
      const viewport = this.deck.getRevealElement()
      const canvas = this.deck.getSlidesElement()
      const transition = this.deck.getConfig().transition
      this.deck.destroy()
      if (transition) viewport?.classList.remove(transition)
      canvas?.classList.remove('slides')
    }
    this.deck = undefined
    this.state = { currentIndex: 0, totalSlides: 0, isReady: false }
  }
}
