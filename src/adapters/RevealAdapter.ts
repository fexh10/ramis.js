import type { RevealApi, RevealConfig } from 'reveal.js'
import { resolveDimensions } from '../core/presentation'
import type {
  EngineConfig,
  EngineSettings,
  EngineSnapshot,
  PresentationEngine,
} from '../core/presentation'

const initialState: EngineSnapshot = {
  currentIndex: 0,
  totalSlides: 0,
  isReady: false,
  canPrevious: false,
  canNext: false,
  fragmentRevision: 0,
}

let deckCount = 0

const backgroundAttributes = [
  'data-background',
  'data-background-color',
  'data-background-gradient',
  'data-background-image',
  'data-background-video',
  'data-background-video-loop',
  'data-background-video-muted',
  'data-background-iframe',
  'data-background-interactive',
  'data-background-size',
  'data-background-position',
  'data-background-repeat',
  'data-background-opacity',
  'data-background-transition',
  'data-preload',
]

export class RevealAdapter implements PresentationEngine {
  private deck?: RevealApi
  private disposed = false
  private settings?: EngineSettings
  private motion?: MediaQueryList
  private animationSheet?: HTMLStyleElement
  private progressElement?: HTMLElement
  private backgroundObserver?: MutationObserver
  private backgroundInteractionBlocked = false
  private initialNavigation?: (event: Event) => void
  private state = initialState
  private listeners = new Set<(state: EngineSnapshot) => void>()

  async initialize(viewport: HTMLElement, config: EngineConfig) {
    if (this.disposed || this.deck) return
    this.settings = config
    const canvas = viewport.firstElementChild
    const totalSlides = canvas?.childElementCount ?? 0
    this.publish({ ...initialState, totalSlides })
    if (!canvas || !totalSlides) return
    const { default: Reveal } = await import('reveal.js')
    if (this.disposed || this.deck) return

    canvas.classList.add('slides')
    viewport.setAttribute('data-ramis-deck', String(++deckCount))
    this.motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    this.motion?.addEventListener('change', this.configureMotion)
    const options: RevealConfig = {
      ...resolveDimensions(config.aspectRatio),
      ...this.revealSettings(this.settings),
      autoAnimate: !this.motion?.matches,
      embedded: true,
      margin: 0,
      minScale: 0.01,
      maxScale: 100,
      center: false,
      navigationMode: 'linear',
      fragments: true,
      fragmentInURL: false,
      controls: false,
      showSlideNumber: 'all',
      keyboard: false,
      touch: false,
      overview: false,
      jumpToSlide: false,
      hash: false,
      history: false,
      loop: false,
      rtl: false,
      respondToHashChanges: false,
      postMessage: false,
      focusBodyOnPageVisibilityChange: false,
      hideInactiveCursor: false,
      scrollActivationWidth: 0,
    }
    const deck = new Reveal(viewport, options)
    this.deck = deck
    deck.on('sync', this.backgroundsSynced)
    const initial = Number.isInteger(config.initialSlide)
      ? config.initialSlide
      : 0
    this.initialNavigation = (
      event: Event & { indexh?: number; indexv?: number },
    ) => {
      if (event.target !== viewport) return
      deck.off('beforeslidechange', this.initialNavigation!)
      this.initialNavigation = undefined
      const index = Math.max(0, Math.min(initial, deck.getTotalSlides() - 1))
      // Start on the requested slide before Reveal can load the first slide's media.
      if (index !== event.indexh || event.indexv) {
        event.preventDefault()
        deck.slide(index, 0)
      }
    }
    deck.on('beforeslidechange', this.initialNavigation)
    this.backgroundObserver = new MutationObserver(
      this.backgroundAttributesChanged,
    )
    this.backgroundObserver.observe(canvas, {
      subtree: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: backgroundAttributes,
    })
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

    deck.on('autoanimate', this.scopeAutoAnimate)
    if (this.initialNavigation) {
      deck.off('beforeslidechange', this.initialNavigation)
      this.initialNavigation = undefined
    }
    deck.on('slidechanged', this.slideChanged)
    deck.on('fragmentshown', this.fragmentChanged)
    deck.on('fragmenthidden', this.fragmentChanged)
    this.updateBackgroundInteraction()
    this.sync()
  }

  configure(settings: EngineSettings) {
    const previous = this.settings
    const parallax = settings.parallaxBackground
    const previousParallax = previous?.parallaxBackground
    if (
      previous?.slideNumber === settings.slideNumber &&
      previous.progress === settings.progress &&
      previous.transition === settings.transition &&
      previous.transitionSpeed === settings.transitionSpeed &&
      previous.backgroundTransition === settings.backgroundTransition &&
      previous.preloadIframes === settings.preloadIframes &&
      previousParallax?.image === parallax?.image &&
      previousParallax?.size === parallax?.size &&
      previousParallax?.horizontal === parallax?.horizontal &&
      previousParallax?.vertical === parallax?.vertical
    )
      return
    this.settings = settings
    this.configureDeck(this.revealSettings(settings))
  }

  private revealSettings({
    slideNumber,
    progress,
    transition,
    transitionSpeed,
    backgroundTransition = 'fade',
    parallaxBackground,
    preloadIframes,
  }: EngineSettings): RevealConfig {
    return {
      slideNumber: slideNumber === true ? 'c' : slideNumber,
      progress,
      transition,
      transitionSpeed,
      backgroundTransition,
      parallaxBackgroundImage: parallaxBackground?.image ?? '',
      parallaxBackgroundSize: parallaxBackground?.size ?? '',
      parallaxBackgroundHorizontal: parallaxBackground?.horizontal ?? null,
      parallaxBackgroundVertical: parallaxBackground?.vertical ?? null,
      preloadIframes: preloadIframes ?? null,
    }
  }

  private configureMotion = () => {
    this.configureDeck({ autoAnimate: !this.motion?.matches })
  }

  private configureDeck(options: RevealConfig) {
    if (this.deck?.isReady()) {
      this.stopBackgroundVideos()
      this.backgroundObserver?.takeRecords()
    }
    this.deck?.configure(options)
  }

  private backgroundAttributesChanged: MutationCallback = (mutations) => {
    const deck = this.deck
    if (!deck?.isReady()) return
    const canvas = deck.getSlidesElement()
    const changed = mutations.some(
      ({ target, attributeName, oldValue }) =>
        target instanceof HTMLElement &&
        target.parentElement === canvas &&
        target.matches('section') &&
        attributeName &&
        target.getAttribute(attributeName) !== oldValue,
    )
    if (!changed) return
    // syncSlide() reuses the active background node and does not start its new media.
    this.stopBackgroundVideos()
    deck.sync()
  }

  private stopBackgroundVideos() {
    // Reveal removes all background nodes during sync and destroy. Stop any playing
    // video before detaching its element. Reveal owns playback when navigating.
    this.deck
      ?.getBackgroundsElement()
      ?.querySelectorAll('video')
      .forEach((video) => {
        if (!video.paused) video.pause()
      })
  }

  private backgroundsSynced = (event: Event) => {
    const deck = this.deck
    if (!deck || event.target !== deck.getRevealElement()) return
    for (const slide of deck.getSlides()) {
      if (!slide.hasAttribute('data-background-video')) continue
      const background = deck.getSlideBackground(slide)
      const hash = background?.getAttribute('data-background-hash')
      if (!background || !hash) continue
      // Reveal reuses videos with identical hashes. Include flags omitted by 6.0.2
      // so adjacent slides sharing a source can still choose different playback options.
      background.setAttribute(
        'data-background-hash',
        `${hash}|${slide.hasAttribute('data-background-video-loop')}|${slide.hasAttribute('data-background-video-muted')}`,
      )
    }
    this.updateBackgroundInteraction()
    // Native sync calculates parallax once before applying the new image size.
    if (deck.getConfig().parallaxBackgroundImage) deck.layout()
  }

  setBackgroundInteraction(blocked: boolean) {
    this.backgroundInteractionBlocked = blocked
    this.updateBackgroundInteraction()
  }

  private updateBackgroundInteraction() {
    const deck = this.deck
    const activeSlide = deck?.getCurrentSlide()
    const interactive =
      activeSlide?.hasAttribute('data-background-interactive') &&
      !this.backgroundInteractionBlocked &&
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

  private scopeAutoAnimate = (event: Event & { sheet?: HTMLStyleElement }) => {
    const viewport = this.deck?.getRevealElement()
    if (!viewport || event.target !== viewport || !event.sheet) return
    this.animationSheet = event.sheet
    // Reveal's unmatched targets share selectors across decks. Scope the
    // generated rules so simultaneous animations can use different timings.
    const scope =
      '[data-ramis-deck="' + viewport.getAttribute('data-ramis-deck') + '"]'
    for (const rule of event.sheet.sheet?.cssRules ?? []) {
      if (rule instanceof CSSStyleRule)
        rule.selectorText = ':where(' + scope + ') ' + rule.selectorText
    }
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

  private slideChanged = (event: Event) => {
    if (event.target === this.deck?.getRevealElement()) {
      this.updateBackgroundInteraction()
      this.sync()
    }
  }

  private fragmentChanged = (event: Event) => {
    if (event.target === this.deck?.getRevealElement()) this.sync(true)
  }

  private sync(fragmentChanged = false) {
    if (!this.deck) return
    const currentIndex = this.deck.getIndices().h
    const totalSlides = this.deck.getTotalSlides()
    const fragments = this.deck.availableFragments()
    this.publish({
      currentIndex,
      totalSlides,
      isReady: true,
      canPrevious: fragments.prev || currentIndex > 0,
      canNext: fragments.next || currentIndex < totalSlides - 1,
      fragmentRevision: this.state.fragmentRevision + Number(fragmentChanged),
    })
  }

  private publish(state: EngineSnapshot) {
    this.state = state
    this.listeners.forEach((listener) => listener(this.state))
  }

  getState() {
    return this.state
  }

  subscribe(listener: (state: EngineSnapshot) => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  next() {
    if (this.state.canNext) this.deck?.next()
  }
  previous() {
    if (this.state.canPrevious) this.deck?.prev()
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
    this.motion?.removeEventListener('change', this.configureMotion)
    this.backgroundObserver?.disconnect()
    if (this.deck) {
      this.deck.off('autoanimate', this.scopeAutoAnimate)
      this.deck.off('slidechanged', this.slideChanged)
      this.deck.off('fragmentshown', this.fragmentChanged)
      this.deck.off('fragmenthidden', this.fragmentChanged)
      this.deck.off('sync', this.backgroundsSynced)
      if (this.initialNavigation)
        this.deck.off('beforeslidechange', this.initialNavigation)
      const viewport = this.deck.getRevealElement()
      const canvas = this.deck.getSlidesElement()
      const transition = this.deck.getConfig().transition
      this.stopBackgroundVideos()
      // Configuring Reveal resets its active animation and removes its sheet.
      if (this.animationSheet?.isConnected)
        this.deck.configure({ autoAnimate: false })
      this.deck.destroy()
      if (transition) viewport?.classList.remove(transition)
      viewport?.removeAttribute('data-ramis-deck')
      viewport?.classList.remove(
        'has-parallax-background',
        'has-dark-background',
        'has-light-background',
      )
      canvas?.classList.remove('slides')
    }
    this.animationSheet = undefined
    this.deck = undefined
    this.state = initialState
  }
}
