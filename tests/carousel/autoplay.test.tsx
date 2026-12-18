// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { Example } from './fixtures'
import { active, button, gallery, playing, tick } from './helpers'
import { setupCarousel } from './setup'

const getBrowserMocks = setupCarousel()

function pointerOver(target: Element, relatedTarget?: Element) {
  const event = new MouseEvent('pointerover', { bubbles: true, relatedTarget })
  Object.defineProperty(event, 'pointerType', { value: 'mouse' })
  fireEvent(target, event)
}

function pointerOut(target: Element) {
  const event = new MouseEvent('pointerout', { bubbles: true })
  Object.defineProperty(event, 'pointerType', { value: 'mouse' })
  fireEvent(target, event)
}

test.each([undefined, 0, -42, NaN, Infinity, 2_147_483_648])(
  'uses a five second interval for %s',
  (interval) => {
    vi.useFakeTimers()
    render(<Example interval={interval} />)
    tick(4999)
    expect(active(1)).toBeInTheDocument()
    tick(1)
    expect(active(2)).toBeInTheDocument()
  },
)

test('uses the configured interval, restarts it on navigation, and wraps via Embla', () => {
  vi.useFakeTimers()
  render(<Example interval={100} />)
  tick(90)
  fireEvent.click(button('Previous item'))
  expect(active(3)).toBeInTheDocument()
  tick(99)
  expect(active(3)).toBeInTheDocument()
  tick(1)
  expect(active(1)).toBeInTheDocument()
})

test('stops non-looping autoplay at the end and can be explicitly restarted', () => {
  vi.useFakeTimers()
  render(<Example interval={100} loop={false} />)
  tick(300)
  expect(active(3)).toBeInTheDocument()
  playing(false)
  fireEvent.click(button('Play autoplay'))
  expect(active(1)).toBeInTheDocument()
  playing(true)
})

test('suspends on hover, focus, drag and visibility without overriding a manual pause', () => {
  const { intersect } = getBrowserMocks()
  vi.useFakeTimers()
  const { container } = render(
    <>
      <Example interval={100} />
      <button>Outside</button>
    </>,
  )
  const region = screen.getByRole('region')
  const viewport = container.querySelector('.ramis-carousel-viewport')!
  pointerOver(region)
  playing(false)
  tick(200)
  expect(active(1)).toBeInTheDocument()
  pointerOut(region)
  playing(true)
  act(() => button('Next item').focus())
  playing(false)
  act(() => screen.getByText('Outside').focus())
  playing(true)
  fireEvent.mouseDown(viewport, { button: 0, buttons: 1 })
  playing(false)
  fireEvent.mouseUp(document, { button: 0 })
  playing(true)
  act(() => intersect(viewport, false))
  playing(false)
  act(() => intersect(viewport, true))
  playing(true)
  const visibility = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('hidden')
  fireEvent(document, new Event('visibilitychange'))
  playing(false)
  visibility.mockReturnValue('visible')
  fireEvent(document, new Event('visibilitychange'))
  playing(true)
  fireEvent.click(button('Pause autoplay'))
  visibility.mockReturnValue('hidden')
  fireEvent(document, new Event('visibilitychange'))
  visibility.mockReturnValue('visible')
  fireEvent(document, new Event('visibilitychange'))
  playing(false)
  tick(200)
  expect(active(1)).toBeInTheDocument()
  fireEvent.click(button('Play autoplay'))
  playing(true)
  tick(100)
  expect(active(2)).toBeInTheDocument()
})

test('uses one playback button that can pause and resume with the mouse or keyboard', () => {
  const { getByRole } = render(
    <>
      <Example />
      <button>Outside</button>
    </>,
  )
  const region = getByRole('region')
  pointerOver(region)
  const play = playing(false)
  expect(gallery().getAllByRole('button', { name: /autoplay/ })).toHaveLength(1)
  pointerOver(play, region)
  expect(playing(true)).toBe(play)
  act(() => region.focus())
  fireEvent.click(play)
  expect(play).toHaveFocus()
  pointerOut(play)
  playing(false)

  act(() => play.focus())
  fireEvent.click(play)
  expect(playing(true)).toHaveFocus()
  act(() => button('Next item').focus())
  playing(false)
  act(() => play.focus())
  playing(true)
  fireEvent.click(play)
  act(() => getByRole('button', { name: 'Outside' }).focus())
  playing(false)
})

test('honors reduced motion until playback is explicitly requested, and can disable autoplay', () => {
  const { setReducedMotion } = getBrowserMocks()
  setReducedMotion(true)
  vi.useFakeTimers()
  const { rerender } = render(<Example interval={100} />)
  tick(200)
  expect(active(1)).toBeInTheDocument()
  fireEvent.click(button('Play autoplay'))
  tick(100)
  expect(active(2)).toBeInTheDocument()
  rerender(<Example interval={100} autoplay={false} />)
  expect(gallery().queryByRole('button', { name: /autoplay/ })).toBeNull()
  tick(300)
  expect(active(2)).toBeInTheDocument()
})

test('disconnects visibility observers and releases document listeners and autoplay on unmount', () => {
  const { disconnect, intersections } = getBrowserMocks()
  vi.useFakeTimers()
  const add = vi.spyOn(document, 'addEventListener')
  const remove = vi.spyOn(document, 'removeEventListener')
  const { unmount } = render(<Example interval={100} />)
  tick(0)
  expect(vi.getTimerCount()).toBeGreaterThan(0)
  unmount()
  expect(disconnect).toHaveBeenCalled()
  expect(intersections.size).toBe(0)
  expect(vi.getTimerCount()).toBe(0)
  const listeners = add.mock.calls.filter(
    ([name]) => name === 'visibilitychange',
  )
  expect(listeners.length).toBeGreaterThan(0)
  for (const args of listeners) expect(remove).toHaveBeenCalledWith(...args)
})
