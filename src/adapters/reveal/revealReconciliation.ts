import type { RevealApi, RevealConfig } from 'reveal.js'
import type { EngineSnapshot } from '../../core/presentation'
import {
  readSlideChanges,
  retainedSlideIndex,
  type RevealSlides,
} from './revealSlides'
import { sortFragments } from './revealFragments'
import { stopBackgroundVideos } from './revealBackgrounds'

export class RevealReconciliation {
  deck?: RevealApi
  canvas?: HTMLElement
  initialIndex = 0
  reconciling = false
  nativeFragmentIndices = new WeakMap<HTMLElement, string | null>()
  visibleFragments = new Set<HTMLElement>()
  hasActivated = false
  private startupDirty = false
  private slideCollection: RevealSlides
  private onSync: (fragmentChanged: boolean) => void
  private updateBackgrounds: () => void

  constructor(
    slides: RevealSlides,
    onSync: (fragmentChanged: boolean) => void,
    updateBackgrounds: () => void,
  ) {
    this.slideCollection = slides
    this.onSync = onSync
    this.updateBackgrounds = updateBackgrounds
  }

  private clampIndex(index: number) {
    return Math.max(0, Math.min(index, this.slideCollection.slides.length - 1))
  }

  reconcile(
    mutations: MutationRecord[],
    state: EngineSnapshot,
    progressEnabled: boolean,
    {
      starting = false,
      settings,
      contentInvalidated = false,
    }: {
      starting?: boolean
      settings?: RevealConfig
      contentInvalidated?: boolean
    } = {},
  ) {
    const deck = this.deck
    const previous = this.slideCollection.slides
    if (!this.canvas) return
    const { readSlides, backgroundsChanged, fragmentSlides } = readSlideChanges(
      this.canvas,
      mutations,
    )
    if (readSlides || starting || contentInvalidated)
      this.slideCollection.refreshSlides(this.canvas)
    if (contentInvalidated)
      for (const { element } of this.slideCollection.slides)
        fragmentSlides.add(element)
    const structureChanged =
      this.slideCollection.slides.length !== previous.length ||
      this.slideCollection.slides.some(
        (slide, index) => slide.element !== previous[index]?.element,
      )
    if (!deck) return
    if (!starting && !state.isReady) {
      this.startupDirty ||=
        deck.isReady() &&
        (structureChanged || backgroundsChanged || fragmentSlides.size > 0)
      if (structureChanged)
        for (const slide of this.slideCollection.slides)
          fragmentSlides.add(slide.element)
      for (const slide of fragmentSlides)
        sortFragments(deck, slide, this.nativeFragmentIndices)
      return
    }
    const changed =
      starting ||
      this.slideCollection.slides !== previous ||
      fragmentSlides.size > 0 ||
      backgroundsChanged
    if (!changed && !settings) return

    const oldActive = deck.getCurrentSlide()
    const retained = retainedSlideIndex(
      this.slideCollection.slides,
      previous,
      oldActive,
    )
    const index =
      retained >= 0
        ? retained
        : this.clampIndex(
            this.hasActivated ? state.currentIndex : this.initialIndex,
          )
    const active = this.slideCollection.slides[index]?.element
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
    for (const { element } of this.slideCollection.slides) {
      if (!previousElements.has(element)) fragmentSlides.add(element)
    }

    this.reconciling = true
    try {
      this.slideCollection.withSlideQueries(() => {
        let fragmentIndex: number | undefined
        for (const slide of fragmentSlides) {
          const sorted = sortFragments(deck, slide, this.nativeFragmentIndices)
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
          stopBackgroundVideos(this.deck)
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
            progressEnabled
          )
            deck.layout()
        }
        if (changed) {
          this.updateBackgrounds()
          this.onSync(fragmentSlides.size > 0)
        }
      })
    } finally {
      this.reconciling = false
    }
  }
}
