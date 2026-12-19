// @vitest-environment jsdom
import { act, fireEvent, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import type { Root } from 'react-dom/client'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { Example } from './fixtures'
import { active, button, playing, tick } from './helpers'
import { setupCarousel } from './setup'

const getBrowserMocks = setupCarousel()

test.each([false, true])(
  'hydrates the server carousel and preserves its live state (reduced motion: %s)',
  async (reducedMotion) => {
    getBrowserMocks().setReducedMotion(reducedMotion)
    vi.useFakeTimers()
    const element = (
      <StrictMode>
        <Example variant="overlay" dots interval={100} />
      </StrictMode>
    )
    const container = document.createElement('div')
    container.innerHTML = renderToString(element)
    document.body.append(container)
    let root: Root | undefined
    try {
      const region = screen.getByRole('region', { name: 'Gallery' })
      const counter = button('Count 0')
      expect(active(1)).toContainElement(counter)
      expect(within(region).getByText('Pipeline')).toBeVisible()
      expect(
        within(region).getByAltText('Delivery console'),
      ).toBeInTheDocument()
      expect(button('Next item')).toBeDisabled()

      const onRecoverableError = vi.fn()
      await act(async () => {
        root = hydrateRoot(container, element, { onRecoverableError })
      })
      expect(onRecoverableError).not.toHaveBeenCalled()
      expect(screen.getByRole('region', { name: 'Gallery' })).toBe(region)
      expect(button('Count 0')).toBe(counter)
      fireEvent.click(counter)
      expect(button('Count 1')).toBe(counter)

      playing(!reducedMotion)
      if (reducedMotion) {
        tick(200)
        expect(active(1)).toBeInTheDocument()
        fireEvent.click(button('Play autoplay'))
      }
      tick(100)
      expect(active(2)).toBeInTheDocument()
      fireEvent.click(playing(true))

      fireEvent.click(button('Expand carousel'))
      const dialog = screen.getByRole('dialog', { name: 'Expanded Gallery' })
      expect(within(dialog).getByRole('region', { name: 'Gallery' })).toBe(
        region,
      )
      expect(active(2)).toBeInTheDocument()
      playing(false)
      fireEvent.click(button('Previous item'))
      expect(button('Count 1')).toBe(counter)
      fireEvent.click(counter)
      fireEvent.click(button('Go to item 3 of 3'))
      expect(active(3)).toBeInTheDocument()

      fireEvent.click(
        within(dialog).getByRole('button', { name: 'Close expanded carousel' }),
      )
      expect(dialog).not.toBeInTheDocument()
      expect(container.querySelector('.ramis-carousel-slot')).toContainElement(
        region,
      )
      tick(200)
      expect(active(3)).toBeInTheDocument()
      fireEvent.click(button('Next item'))
      expect(button('Count 2')).toBe(counter)
      fireEvent.click(button('Play autoplay'))
      tick(100)
      expect(active(2)).toBeInTheDocument()
      expect(onRecoverableError).not.toHaveBeenCalled()
    } finally {
      act(() => root?.unmount())
      container.remove()
    }
  },
)
