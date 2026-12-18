import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { mockCanvas } from './canvas-mocks'

export function setupPresentationTools() {
  let canvasMocks: ReturnType<typeof mockCanvas>
  beforeEach(() => {
    canvasMocks = mockCanvas()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.clearAllMocks()
    vi.useRealTimers()
    Reflect.deleteProperty(document, 'fullscreenElement')
  })

  return () => canvasMocks
}
