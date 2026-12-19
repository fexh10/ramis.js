import type { RevealConfig } from 'reveal.js'
import { resolveDimensions } from '../../core/presentation'
import type {
  EngineConfig,
  EngineSettings,
  EngineState,
} from '../../core/presentation'
import { revealSettings } from './revealConfig'
import { sortFragments } from './revealFragments'
import { scopeAutoAnimate } from './revealAutoAnimate'
import { stopBackgroundVideos } from './revealBackgrounds'
import { RevealProgress } from './revealProgress'
import {
  scopeRevealViewport,
  slideAttributes,
  type RevealSlides,
} from './revealSlides'
import type { RevealReconciliation } from './revealReconciliation'
import { RevealStartup } from './revealStartup'

type LifecycleHooks = {
  settings: () => EngineSettings
  slidesDiscovered: () => void
  contentChanged: MutationCallback
  ready: (records: MutationRecord[]) => void
  configureMotion: (matches: boolean) => void
  flushContent: () => void
  backgroundsSynced: (event: Event) => void
  slideChanged: (event: Event) => void
  fragmentChanged: (event: Event) => void
}

let deckCount = 0

export class RevealLifecycle {
  private disposed = false
  private motion?: MediaQueryList
  private animationSheet?: HTMLStyleElement
  private progress?: RevealProgress
  private viewport?: HTMLElement
  private startup?: RevealStartup
  contentObserver?: MutationObserver
  private restoreViewportQueries?: () => void
  private initialNavigation?: (event: Event) => void
  private slideCollection: RevealSlides
  private reconciliation: RevealReconciliation
  private hooks: LifecycleHooks

  constructor(
    slides: RevealSlides,
    reconciliation: RevealReconciliation,
    hooks: LifecycleHooks,
  ) {
    this.slideCollection = slides
    this.reconciliation = reconciliation
    this.hooks = hooks
  }
  canInitialize() {
    return !this.disposed && !this.reconciliation.canvas
  }

  get isDisposed() {
    return this.disposed
  }

  private clampIndex(index: number) {
    return Math.max(0, Math.min(index, this.slideCollection.slides.length - 1))
  }
  private configureMotion = () => {
    if (!this.disposed) this.hooks.configureMotion(!!this.motion?.matches)
  }
  private scopeAutoAnimate = (event: Event & { sheet?: HTMLStyleElement }) => {
    const viewport = this.reconciliation.deck?.getRevealElement()
    if (!viewport || event.target !== viewport || !event.sheet) return
    this.animationSheet = event.sheet
    scopeAutoAnimate(event, viewport)
  }

  async initialize(viewport: HTMLElement, config: EngineConfig) {
    if (this.disposed || this.reconciliation.canvas) return
    const canvas = viewport.firstElementChild
    if (!(canvas instanceof HTMLElement)) return
    this.reconciliation.canvas = canvas
    this.reconciliation.initialIndex = Number.isInteger(config.initialSlide)
      ? config.initialSlide
      : 0
    this.slideCollection.refreshSlides(this.reconciliation.canvas)
    this.hooks.slidesDiscovered()
    if (this.disposed) return
    this.contentObserver = new MutationObserver((records, observer) => {
      if (!this.disposed) this.hooks.contentChanged(records, observer)
    })
    this.contentObserver.observe(canvas, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: slideAttributes,
    })
    const { default: Reveal } = await import('reveal.js')
    if (this.disposed || this.reconciliation.deck) return

    this.slideCollection.refreshSlides(this.reconciliation.canvas)
    this.viewport = viewport
    canvas.classList.add('slides')
    this.restoreViewportQueries = scopeRevealViewport(viewport)
    viewport.setAttribute('data-ramis-deck', String(++deckCount))
    this.motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    this.motion?.addEventListener('change', this.configureMotion)
    const options: RevealConfig = {
      ...resolveDimensions(config.aspectRatio),
      ...revealSettings(this.hooks.settings()),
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
    this.reconciliation.deck = deck
    for (const { element } of this.slideCollection.slides)
      sortFragments(deck, element, this.reconciliation.nativeFragmentIndices)
    deck.on('sync', this.hooks.backgroundsSynced)
    this.initialNavigation = (
      event: Event & { indexh?: number; indexv?: number },
    ) => {
      if (this.disposed || event.target !== viewport) return
      deck.off('beforeslidechange', this.initialNavigation!)
      this.initialNavigation = undefined
      const index = this.clampIndex(this.reconciliation.initialIndex)
      // Start on the requested slide before Reveal can load the first slide's media.
      if (index !== event.indexh || event.indexv) {
        event.preventDefault()
        deck.slide(index, 0)
      }
    }
    deck.on('beforeslidechange', this.initialNavigation)
    this.slideCollection.starting = true
    this.startup = new RevealStartup()
    const ready = this.startup.initialize(deck, viewport)
    // Reveal merges URL parameters during initialize, before its async startup.
    if (!this.disposed) deck.configure(options)
    await ready
    if (this.disposed) return
    this.startup = undefined
    this.slideCollection.starting = false

    // Reveal renders a hash link, but Ramis keeps hash navigation disabled.
    viewport.querySelector(':scope > .slide-number')?.setAttribute('inert', '')
    this.progress = new RevealProgress(deck, this.slideCollection, () =>
      this.hooks.flushContent(),
    )

    deck.on('autoanimate', this.scopeAutoAnimate)
    if (this.initialNavigation) {
      deck.off('beforeslidechange', this.initialNavigation)
      this.initialNavigation = undefined
    }
    deck.on('slidechanged', this.hooks.slideChanged)
    deck.on('fragmentshown', this.hooks.fragmentChanged)
    deck.on('fragmenthidden', this.hooks.fragmentChanged)
    this.hooks.ready(this.contentObserver.takeRecords())
  }

  updateProgress(state: EngineState, available: boolean) {
    this.progress?.update(state.currentIndex, state.totalSlides, available)
  }

  destroy() {
    if (this.disposed) return
    this.disposed = true
    this.progress?.destroy()
    this.progress = undefined
    this.motion?.removeEventListener('change', this.configureMotion)
    this.motion = undefined
    this.contentObserver?.disconnect()
    this.contentObserver = undefined
    const { deck, canvas } = this.reconciliation
    const viewport = this.viewport
    this.reconciliation.deck = undefined
    try {
      if (deck && viewport && canvas) {
        this.startup?.cancel(deck, viewport, canvas)
        deck.off('autoanimate', this.scopeAutoAnimate)
        deck.off('slidechanged', this.hooks.slideChanged)
        deck.off('fragmentshown', this.hooks.fragmentChanged)
        deck.off('fragmenthidden', this.hooks.fragmentChanged)
        deck.off('sync', this.hooks.backgroundsSynced)
        if (this.initialNavigation)
          deck.off('beforeslidechange', this.initialNavigation)
        stopBackgroundVideos(deck)
        this.slideCollection.withSlideQueries(() => {
          // Configuring Reveal resets its active animation and removes its sheet.
          try {
            if (this.animationSheet?.isConnected)
              deck.configure({ autoAnimate: false })
          } finally {
            deck.destroy()
          }
        })
      }
    } finally {
      if (viewport) {
        const transition = deck?.getConfig().transition
        if (transition) viewport.classList.remove(transition)
        viewport.removeAttribute('data-ramis-deck')
        viewport.classList.remove(
          'reveal-viewport',
          'has-parallax-background',
          'has-dark-background',
          'has-light-background',
        )
        canvas?.classList.remove('slides', 'no-transition')
      }
      this.restoreViewportQueries?.()
      this.restoreViewportQueries = undefined
      this.slideCollection.starting = false
      this.slideCollection.destroy()
      this.reconciliation.canvas = undefined
      this.reconciliation.visibleFragments.clear()
      this.animationSheet = undefined
      this.initialNavigation = undefined
      this.startup = undefined
      this.viewport = undefined
    }
  }
}
