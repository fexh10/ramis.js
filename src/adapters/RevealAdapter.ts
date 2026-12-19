import type { RevealApi, RevealConfig } from 'reveal.js'
import { resolveDimensions } from '../core/presentation'
import type {
  EngineConfig,
  EngineSettings,
  EngineSnapshot,
  MountedSlide,
  PresentationEngine,
} from '../core/presentation'
import {
  readSlideChanges,
  retainedSlideIndex,
  scopeRevealSlide,
  scopeRevealViewport,
  slideAttributes,
  slideRoot,
} from './revealSlides'

const initialState: EngineSnapshot = {
  currentIndex: 0,
  totalSlides: 0,
  isReady: false,
  slides: [],
  canPrevious: false,
  canNext: false,
  fragmentRevision: 0,
}

let deckCount = 0

export class RevealAdapter implements PresentationEngine {
  private deck?: RevealApi
  private disposed = false
  private settings?: EngineSettings
  private motion?: MediaQueryList
  private animationSheet?: HTMLStyleElement
  private progressElement?: HTMLElement
  private canvas?: HTMLElement
  private contentObserver?: MutationObserver
  private restoreViewportQueries?: () => void
  private slideQueries = new Map<HTMLElement, () => void>()
  private queryingSlides = false
  private starting = false
  private startupDirty = false
  private reconciling = false
  private slides: readonly MountedSlide[] = []
  private initialIndex = 0
  private hasActivated = false
  private nativeFragmentIndices = new WeakMap<HTMLElement, string | null>()
  private visibleFragments = new Set<HTMLElement>()
  private backgroundInteractionBlocked = false
  private initialNavigation?: (event: Event) => void
  private state = initialState
  private listeners = new Set<(state: EngineSnapshot) => void>()

  async initialize(viewport: HTMLElement, config: EngineConfig) {
    if (this.disposed || this.canvas) return
    this.settings = config
    const canvas = viewport.firstElementChild
    if (!(canvas instanceof HTMLElement)) return
    this.canvas = canvas
    this.initialIndex = Number.isInteger(config.initialSlide)
      ? config.initialSlide
      : 0
    this.refreshSlides()
    this.publish({
      ...initialState,
      slides: this.slides,
      totalSlides: this.slides.length,
    })
    this.contentObserver = new MutationObserver(this.contentChanged)
    this.contentObserver.observe(canvas, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: slideAttributes,
    })
    const { default: Reveal } = await import('reveal.js')
    if (this.disposed || this.deck) return

    this.refreshSlides()
    canvas.classList.add('slides')
    this.restoreViewportQueries = scopeRevealViewport(viewport)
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
      sortFragmentsOnSync: false,
      showHiddenSlides: true,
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
    for (const { element } of this.slides) this.sortFragments(deck, element)
    deck.on('sync', this.backgroundsSynced)
    this.initialNavigation = (
      event: Event & { indexh?: number; indexv?: number },
    ) => {
      if (event.target !== viewport) return
      deck.off('beforeslidechange', this.initialNavigation!)
      this.initialNavigation = undefined
      const index = this.clampIndex(this.initialIndex)
      // Start on the requested slide before Reveal can load the first slide's media.
      if (index !== event.indexh || event.indexv) {
        event.preventDefault()
        deck.slide(index, 0)
      }
    }
    deck.on('beforeslidechange', this.initialNavigation)
    this.starting = true
    const ready = deck.initialize()
    // Reveal merges URL parameters during initialize, before its async startup.
    deck.configure(options)
    await ready
    this.starting = false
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
    this.reconcile(this.contentObserver.takeRecords(), true)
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
    if (this.state.isReady && this.contentObserver)
      this.reconcile(this.contentObserver.takeRecords(), false, options)
    else this.withSlideQueries(() => this.deck?.configure(options))
  }

  private withSlideQueries<T>(run: () => T): T {
    const previous = this.queryingSlides
    this.queryingSlides = true
    try {
      return run()
    } finally {
      this.queryingSlides = previous
    }
  }

  private refreshSlides() {
    const previous = new Map(this.slides.map((slide) => [slide.element, slide]))
    const slides = Array.from(
      this.canvas?.querySelectorAll<HTMLElement>(`:scope > ${slideRoot}`) ?? [],
      (element) => {
        if (!this.slideQueries.has(element)) {
          this.slideQueries.set(
            element,
            scopeRevealSlide(
              element,
              () => this.starting || this.queryingSlides,
            ),
          )
        }
        const id = element.getAttribute('id') ?? undefined
        const title = element.getAttribute('aria-label') ?? undefined
        const existing = previous.get(element)
        previous.delete(element)
        if (
          existing &&
          existing.metadata.id === id &&
          existing.metadata.title === title
        )
          return existing
        const key = element.getAttribute('data-ramis-slide')!
        return { element, key, metadata: { id, title } }
      },
    )
    for (const element of previous.keys()) {
      this.slideQueries.get(element)?.()
      this.slideQueries.delete(element)
    }
    if (
      slides.length !== this.slides.length ||
      slides.some((slide, index) => slide !== this.slides[index])
    )
      this.slides = slides
  }

  private sortFragments(deck: RevealApi, slide: HTMLElement) {
    for (const fragment of slide.querySelectorAll<HTMLElement>('.fragment')) {
      if (!this.nativeFragmentIndices.has(fragment))
        this.nativeFragmentIndices.set(
          fragment,
          fragment.getAttribute('data-fragment-index'),
        )
      const index =
        fragment.getAttribute('data-ramis-fragment') ??
        this.nativeFragmentIndices.get(fragment)
      // Reveal renumbers indices in place. Restore the authored input before sorting.
      if (index) fragment.setAttribute('data-fragment-index', index)
      else fragment.removeAttribute('data-fragment-index')
    }
    return deck.syncFragments(slide)
  }

  private contentChanged: MutationCallback = (mutations) =>
    this.reconcile(mutations)

  private flushContent() {
    const records = this.contentObserver?.takeRecords()
    if (records?.length) this.reconcile(records)
  }

  private clampIndex(index: number) {
    return Math.max(0, Math.min(index, this.slides.length - 1))
  }

  private reconcile(
    mutations: MutationRecord[],
    starting = false,
    settings?: RevealConfig,
  ) {
    const deck = this.deck
    const previous = this.slides
    if (!this.canvas) return
    const { readSlides, backgroundsChanged, fragmentSlides } = readSlideChanges(
      this.canvas,
      mutations,
    )
    if (readSlides || starting) this.refreshSlides()
    const structureChanged =
      this.slides.length !== previous.length ||
      this.slides.some(
        (slide, index) => slide.element !== previous[index]?.element,
      )
    if (!deck) return
    if (!starting && !this.state.isReady) {
      this.startupDirty ||=
        deck.isReady() &&
        (structureChanged || backgroundsChanged || fragmentSlides.size > 0)
      if (structureChanged)
        for (const slide of this.slides) fragmentSlides.add(slide.element)
      for (const slide of fragmentSlides) this.sortFragments(deck, slide)
      return
    }
    const changed =
      starting ||
      this.slides !== previous ||
      fragmentSlides.size > 0 ||
      backgroundsChanged
    if (!changed && !settings) return

    const oldActive = deck.getCurrentSlide()
    const retained = retainedSlideIndex(this.slides, previous, oldActive)
    const index =
      retained >= 0
        ? retained
        : this.clampIndex(
            this.hasActivated ? this.state.currentIndex : this.initialIndex,
          )
    const active = this.slides[index]?.element
    const reselect =
      active && (active !== oldActive || deck.getIndices().h !== index)
    const needsSync =
      structureChanged ||
      backgroundsChanged ||
      reselect ||
      this.startupDirty ||
      settings
    this.startupDirty = false
    const previousElements = new Set(previous.map(({ element }) => element))
    for (const { element } of this.slides) {
      if (!previousElements.has(element)) fragmentSlides.add(element)
    }

    this.reconciling = true
    try {
      this.withSlideQueries(() => {
        let fragmentIndex: number | undefined
        for (const slide of fragmentSlides) {
          const sorted = this.sortFragments(deck, slide)
          if (slide !== active || slide !== oldActive) continue
          const indices = new Set<string>()
          fragmentIndex = -1
          for (const fragment of sorted) {
            if (fragment.classList.contains('disabled')) continue
            indices.add(fragment.getAttribute('data-fragment-index')!)
            if (this.visibleFragments.has(fragment))
              fragmentIndex = indices.size - 1
          }
          if (!indices.size) slide.removeAttribute('data-fragment')
        }

        if (needsSync) {
          // A structural sync recreates the native background layer.
          this.stopBackgroundVideos()
          if (reselect) {
            deck.getBackgroundsElement()?.replaceChildren()
            const config = deck.getConfig()
            const autoAnimate = config.autoAnimate
            config.autoAnimate = false
            try {
              deck.slide(index, 0, fragmentIndex)
            } finally {
              config.autoAnimate = autoAnimate
            }
          }
          const config = deck.getConfig()
          const autoPlayMedia = config.autoPlayMedia
          // Reveal retains its old current node until a new slide can be selected.
          if (!active) config.autoPlayMedia = false
          try {
            if (settings) deck.configure(settings)
            else deck.sync()
          } finally {
            config.autoPlayMedia = autoPlayMedia
          }
        }
        if (fragmentIndex !== undefined && !reselect) {
          deck.navigateFragment(fragmentIndex)
          if (
            !active?.querySelector('.fragment:not(.disabled)') &&
            this.settings?.progress
          )
            deck.layout()
        }
        if (changed) {
          this.updateBackgroundInteraction()
          this.sync(fragmentSlides.size > 0)
        }
      })
    } finally {
      this.reconciling = false
    }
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
    const viewport = deck?.getRevealElement()
    if (!deck || !viewport || event.target !== viewport) return
    if (!this.slides.length)
      viewport.querySelector(':scope > .slide-number')?.replaceChildren()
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
    if (this.slides.length)
      this.withSlideQueries(() =>
        progress.dispatchEvent(
          new MouseEvent('click', { clientX, cancelable: true }),
        ),
      )
  }

  private slideChanged = (event: Event) => {
    if (!this.reconciling && event.target === this.deck?.getRevealElement()) {
      this.updateBackgroundInteraction()
      this.sync()
    }
  }

  private fragmentChanged = (event: Event) => {
    if (!this.reconciling && event.target === this.deck?.getRevealElement())
      this.sync(true)
  }

  private sync(fragmentChanged = false) {
    if (!this.deck) return
    const totalSlides = this.slides.length
    const currentIndex = totalSlides ? this.deck.getIndices().h : 0
    const active = this.slides[currentIndex]?.element
    const fragments = active
      ? this.deck.availableFragments()
      : { prev: false, next: false }
    this.hasActivated ||= !!active
    this.visibleFragments = new Set(
      active?.querySelectorAll<HTMLElement>('.fragment.visible'),
    )
    this.publish({
      currentIndex,
      totalSlides,
      slides: this.slides,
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
    this.flushContent()
    if (this.state.canNext) this.withSlideQueries(() => this.deck?.next())
  }
  previous() {
    this.flushContent()
    if (this.state.canPrevious) this.withSlideQueries(() => this.deck?.prev())
  }
  goTo(index: number) {
    this.flushContent()
    const { isReady, currentIndex, totalSlides } = this.state
    if (
      isReady &&
      Number.isInteger(index) &&
      index >= 0 &&
      index < totalSlides &&
      index !== currentIndex
    )
      this.withSlideQueries(() => this.deck?.slide(index))
  }
  layout() {
    if (this.state.isReady) this.withSlideQueries(() => this.deck?.layout())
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
    this.contentObserver?.disconnect()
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
      this.withSlideQueries(() => {
        if (this.animationSheet?.isConnected)
          this.deck?.configure({ autoAnimate: false })
        this.deck?.destroy()
      })
      if (transition) viewport?.classList.remove(transition)
      viewport?.removeAttribute('data-ramis-deck')
      viewport?.classList.remove(
        'has-parallax-background',
        'has-dark-background',
        'has-light-background',
      )
      canvas?.classList.remove('slides')
    }
    this.restoreViewportQueries?.()
    for (const restore of this.slideQueries.values()) restore()
    this.slideQueries.clear()
    this.slides = []
    this.visibleFragments.clear()
    this.animationSheet = undefined
    this.deck = undefined
    this.state = initialState
  }
}
