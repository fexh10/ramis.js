import type { ParallaxBackground } from './background'

const dimensions = {
  '16:9': [1920, 1080],
  '4:3': [1440, 1080],
  '16:10': [1728, 1080],
  '21:9': [2520, 1080],
  '1:1': [1080, 1080],
  '9:16': [1080, 1920],
} as const

export type AspectRatio = keyof typeof dimensions
export type Transition =
  'none' | 'fade' | 'slide' | 'convex' | 'concave' | 'zoom'
export type TransitionSpeed = 'default' | 'fast' | 'slow'
export type SlideNumber = boolean | 'c' | 'c/t' | 'h.v' | 'h/v'
export interface SlideMetadata {
  id?: string
  title?: string
}

/** @internal */
export function resolveDimensions(ratio: AspectRatio = '16:9') {
  const [width, height] = dimensions[ratio]
  return { width, height }
}

/** @internal */
export interface EngineDisplayConfig {
  slideNumber: SlideNumber
  progress: boolean
}

/** @internal */
export interface EngineSettings extends EngineDisplayConfig {
  transition: Transition
  transitionSpeed: TransitionSpeed
  backgroundTransition?: Transition
  parallaxBackground?: ParallaxBackground
  preloadIframes?: boolean
}

/** @internal */
export interface EngineConfig extends EngineSettings {
  aspectRatio: AspectRatio
  initialSlide: number
}

/** @internal */
export interface EngineState {
  currentIndex: number
  totalSlides: number
  isReady: boolean
}

/** @internal */
export interface MountedSlide {
  element: HTMLElement
  metadata: SlideMetadata
  key: string
}

/** @internal */
export interface EngineSnapshot extends EngineState {
  slides: readonly MountedSlide[]
  canPrevious: boolean
  canNext: boolean
  fragmentStep: number
  totalFragmentSteps: number
  fragmentRevision: number
}

/** @internal */
export interface PresentationEngine {
  initialize(viewport: HTMLElement, config: EngineConfig): Promise<void>
  configure(config: EngineSettings): void
  setBackgroundInteraction(blocked: boolean): void
  destroy(): void
  next(): void
  previous(): void
  goTo(index: number): void
  getState(): EngineSnapshot
  subscribe(listener: (state: EngineSnapshot) => void): () => void
  reconcileContent(): void
  layout(): void
}
