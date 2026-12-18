import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { mockCarouselBrowser } from './browser-mocks'

export function setupCarousel() {
  let browserMocks: ReturnType<typeof mockCarouselBrowser>
  beforeEach(() => {
    browserMocks = mockCarouselBrowser()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.useRealTimers()
    Reflect.deleteProperty(document, 'fullscreenElement')
  })

  return () => browserMocks
}
