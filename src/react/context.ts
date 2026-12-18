import { createContext, useContext } from 'react'
import type { EngineState, SlideMetadata } from '../core/presentation.js'

export interface PresentationState extends EngineState {
  slides: readonly SlideMetadata[]
  currentSlide: SlideMetadata | undefined
  canPrevious: boolean
  canNext: boolean
  isFullscreen: boolean
  next(): void
  previous(): void
  goTo(index: number): void
  toggleFullscreen(): Promise<void>
}

/** @internal */
export const PresentationContext = createContext<
  (PresentationState & { fragmentRevision: number }) | null
>(null)

export function usePresentation(): PresentationState {
  const value = useContext(PresentationContext)
  if (!value)
    throw new Error('usePresentation must be used inside a <Presentation>.')
  return value
}
