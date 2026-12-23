import { RevealReconciliation } from './reveal/revealReconciliation'
import { RevealLifecycle } from './reveal/revealLifecycle'
import { updateBackgroundInteraction } from './reveal/revealBackgrounds'
import type { RevealConfig } from 'reveal.js'
import { revealSettings, sameRevealSettings } from './reveal/revealConfig'
import type {
  EngineConfig,
  EngineSettings,
  EngineSnapshot,
  PresentationEngine,
} from '../core/presentation'
import { RevealSlides } from './reveal/revealSlides'

const initialState: EngineSnapshot = {
  currentIndex: 0,
  totalSlides: 0,
  isReady: false,
  slides: [],
  canPrevious: false,
  canNext: false,
  fragmentStep: 0,
  totalFragmentSteps: 0,
  fragmentRevision: 0,
}

export class RevealAdapter implements PresentationEngine {
  private settings?: EngineSettings
  private slideCollection = new RevealSlides()
  private reconciliation = new RevealReconciliation(
    this.slideCollection,
    (changed) => this.sync(changed),
    () =>
      updateBackgroundInteraction(
        this.reconciliation.deck,
        this.backgroundInteractionBlocked,
      ),
  )
  private backgroundInteractionBlocked = false
  private contentInvalidated = false
  private lifecycle = new RevealLifecycle(
    this.slideCollection,
    this.reconciliation,
    {
      settings: () => this.settings!,
      slidesDiscovered: () =>
        this.publish({
          ...initialState,
          slides: this.slideCollection.slides,
          totalSlides: this.slideCollection.slides.length,
        }),
      contentChanged: (records) =>
        this.reconciliation.reconcile(
          records,
          this.state,
          !!this.settings?.progress,
        ),
      ready: (records) => {
        const contentInvalidated = this.contentInvalidated
        this.contentInvalidated = false
        this.reconciliation.reconcile(
          records,
          this.state,
          !!this.settings?.progress,
          { starting: true, contentInvalidated },
        )
        if (contentInvalidated) this.layout()
      },
      configureMotion: (matches) =>
        this.configureDeck({ autoAnimate: !matches }),
      flushContent: () => this.flushContent(),
      backgroundsSynced: (event) => this.backgroundsSynced(event),
      slideChanged: (event) => this.slideChanged(event),
      fragmentChanged: (event) => this.fragmentChanged(event),
    },
  )
  private state = initialState
  private listeners = new Set<(state: EngineSnapshot) => void>()

  async initialize(viewport: HTMLElement, config: EngineConfig) {
    if (!this.lifecycle.canInitialize()) return
    this.settings = config
    try {
      await this.lifecycle.initialize(viewport, config)
    } catch (error) {
      if (this.lifecycle.isDisposed) return
      this.destroy()
      throw error
    }
  }

  configure(settings: EngineSettings) {
    if (sameRevealSettings(this.settings, settings)) return
    this.settings = settings
    this.updateProgress()
    this.configureDeck(revealSettings(settings))
  }

  private configureDeck(options: RevealConfig) {
    if (this.state.isReady && this.lifecycle.contentObserver)
      this.reconciliation.reconcile(
        this.lifecycle.contentObserver.takeRecords(),
        this.state,
        !!this.settings?.progress,
        { settings: options },
      )
    else
      this.slideCollection.withSlideQueries(() =>
        this.reconciliation.deck?.configure(options),
      )
  }

  private flushContent() {
    const records = this.lifecycle.contentObserver?.takeRecords()
    if (records?.length)
      this.reconciliation.reconcile(
        records,
        this.state,
        !!this.settings?.progress,
      )
  }

  private backgroundsSynced = (event: Event) => {
    const deck = this.reconciliation.deck
    const viewport = deck?.getRevealElement()
    if (!deck || !viewport || event.target !== viewport) return
    if (!this.slideCollection.slides.length)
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
    updateBackgroundInteraction(
      this.reconciliation.deck,
      this.backgroundInteractionBlocked,
    )
    // Native sync calculates parallax once before applying the new image size.
    if (deck.getConfig().parallaxBackgroundImage) deck.layout()
  }

  setBackgroundInteraction(blocked: boolean) {
    this.backgroundInteractionBlocked = blocked
    this.updateProgress()
    updateBackgroundInteraction(
      this.reconciliation.deck,
      this.backgroundInteractionBlocked,
    )
  }

  private slideChanged = (event: Event) => {
    if (
      !this.reconciliation.reconciling &&
      event.target === this.reconciliation.deck?.getRevealElement()
    ) {
      updateBackgroundInteraction(
        this.reconciliation.deck,
        this.backgroundInteractionBlocked,
      )
      this.sync()
    }
  }

  private fragmentChanged = (event: Event) => {
    if (
      !this.reconciliation.reconciling &&
      event.target === this.reconciliation.deck?.getRevealElement()
    )
      this.sync(true)
  }

  private sync(fragmentChanged = false) {
    if (!this.reconciliation.deck) return
    const totalSlides = this.slideCollection.slides.length
    const currentIndex = totalSlides
      ? this.reconciliation.deck.getIndices().h
      : 0
    const active = this.slideCollection.slides[currentIndex]?.element
    const fragments = active
      ? this.reconciliation.deck.availableFragments()
      : { prev: false, next: false }
    this.reconciliation.hasActivated ||= !!active
    const visibleFragments = new Set<HTMLElement>()
    const steps = new Set<string>()
    const visibleSteps = new Set<string>()
    for (const fragment of active?.querySelectorAll<HTMLElement>('.fragment') ??
      []) {
      const visible = fragment.classList.contains('visible')
      if (visible) visibleFragments.add(fragment)
      const index = fragment.getAttribute('data-fragment-index')
      if (index === null || fragment.classList.contains('disabled')) continue
      steps.add(index)
      if (visible) visibleSteps.add(index)
    }
    this.reconciliation.visibleFragments = visibleFragments
    this.publish({
      currentIndex,
      totalSlides,
      slides: this.slideCollection.slides,
      isReady: true,
      canPrevious: fragments.prev || currentIndex > 0,
      canNext: fragments.next || currentIndex < totalSlides - 1,
      fragmentStep: visibleSteps.size,
      totalFragmentSteps: steps.size,
      fragmentRevision: this.state.fragmentRevision + Number(fragmentChanged),
    })
  }

  private publish(state: EngineSnapshot) {
    this.state = state
    this.updateProgress()
    this.listeners.forEach((listener) => listener(this.state))
  }

  private updateProgress() {
    this.lifecycle.updateProgress(
      this.state,
      this.state.isReady &&
        !!this.settings?.progress &&
        !this.backgroundInteractionBlocked,
    )
  }

  getState() {
    return this.state
  }

  subscribe(listener: (state: EngineSnapshot) => void) {
    if (this.lifecycle.isDisposed) return () => {}
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  next() {
    this.flushContent()
    if (this.state.canNext)
      this.slideCollection.withSlideQueries(() =>
        this.reconciliation.deck?.next(),
      )
  }
  previous() {
    this.flushContent()
    if (this.state.canPrevious)
      this.slideCollection.withSlideQueries(() =>
        this.reconciliation.deck?.prev(),
      )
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
      this.slideCollection.withSlideQueries(() =>
        this.reconciliation.deck?.slide(index),
      )
  }
  reconcileContent() {
    if (this.lifecycle.isDisposed) return
    if (!this.state.isReady) {
      this.contentInvalidated = true
      return
    }
    this.reconciliation.reconcile(
      this.lifecycle.contentObserver?.takeRecords() ?? [],
      this.state,
      !!this.settings?.progress,
      { contentInvalidated: true },
    )
    this.layout()
  }

  layout() {
    if (this.state.isReady)
      this.slideCollection.withSlideQueries(() =>
        this.reconciliation.deck?.layout(),
      )
  }

  destroy() {
    this.listeners.clear()
    this.state = initialState
    this.lifecycle.destroy()
  }
}
