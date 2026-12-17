const dimensions = {
  '16:9': [1920, 1080],
  '4:3': [1440, 1080],
  '16:10': [1728, 1080],
  '21:9': [2520, 1080],
  '1:1': [1080, 1080],
  '9:16': [1080, 1920],
} as const

export type AspectRatio = keyof typeof dimensions
export type Transition = 'none' | 'fade' | 'slide'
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
export interface EngineConfig {
  aspectRatio: AspectRatio
  transition: Transition
  initialSlide: number
}

export interface EngineState {
  currentIndex: number
  totalSlides: number
  isReady: boolean
}

/** @internal */
export interface PresentationEngine {
  initialize(viewport: HTMLElement, config: EngineConfig): Promise<void>
  destroy(): void
  next(): void
  previous(): void
  goTo(index: number): void
  getState(): EngineState
  subscribe(listener: (state: EngineState) => void): () => void
  layout(): void
}
