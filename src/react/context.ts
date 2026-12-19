import { createContext, useContext } from 'react'
import type { SlideMetadata } from '../core/presentation.js'
import type { PresentationTool } from '../tools/config.js'

export interface PresentationState {
  currentIndex: number
  totalSlides: number
  isReady: boolean
  slides: readonly SlideMetadata[]
  currentSlide: SlideMetadata | undefined
  canPrevious: boolean
  canNext: boolean
  isFullscreen: boolean
  fragmentStep: number
  totalFragmentSteps: number
  toolsAvailable: boolean
  activeTool: PresentationTool
  canUndo: boolean
  canRedo: boolean
  canClear: boolean
  selectTool(tool: PresentationTool): void
  undoAnnotation(): boolean
  redoAnnotation(): boolean
  clearAnnotations(): boolean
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
