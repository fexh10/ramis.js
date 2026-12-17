// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { RevealAdapter } from '../src/adapters/RevealAdapter'
import { resolveDimensions } from '../src/core/presentation'

test('the default logical canvas is 16:9', () => {
  expect(resolveDimensions()).toEqual({ width: 1920, height: 1080 })
})

test.each([
  ['16:9', 1920, 1080],
  ['4:3', 1440, 1080],
  ['16:10', 1728, 1080],
  ['21:9', 2520, 1080],
  ['1:1', 1080, 1080],
  ['9:16', 1080, 1920],
] as const)('resolves %s', (ratio, width, height) => {
  expect(resolveDimensions(ratio)).toEqual({ width, height })
})

function setup() {
  const viewport = document.createElement('div')
  viewport.innerHTML =
    '<div><section></section><section></section><section></section></div>'
  const engine = new RevealAdapter()
  const listener = vi.fn()
  const unsubscribe = engine.subscribe(listener)
  const ready = engine.initialize(viewport, {
    aspectRatio: '4:3',
    initialSlide: 10,
    transition: 'fade',
  })
  return { viewport, engine, listener, unsubscribe, ready }
}

test('the adapter clamps initialization, emits actual changes and releases the deck', async () => {
  const { viewport, engine, listener, unsubscribe, ready } = setup()
  listener.mockClear()
  engine.next()
  expect(engine.getState().isReady).toBe(false)
  await ready
  expect(viewport.classList.contains('fade')).toBe(true)
  expect(viewport.firstElementChild?.getAttribute('style')).toContain('1440px')
  expect(listener).toHaveBeenCalledWith({
    currentIndex: 2,
    totalSlides: 3,
    isReady: true,
  })
  engine.next()
  engine.goTo(-1)
  engine.goTo(1.5)
  engine.goTo(3)
  expect(listener).toHaveBeenCalledTimes(1)
  engine.previous()
  expect(engine.getState().currentIndex).toBe(1)
  engine.goTo(0)
  engine.previous()
  expect(listener).toHaveBeenCalledTimes(3)
  unsubscribe()
  engine.next()
  expect(engine.getState().currentIndex).toBe(1)
  expect(listener).toHaveBeenCalledTimes(3)
  engine.destroy()
  expect(viewport.querySelector('.controls')).toBeNull()
  expect(engine.getState().isReady).toBe(false)
})

test('disposing before the async import resolves prevents startup', async () => {
  const { viewport, engine, listener, ready } = setup()
  engine.destroy()
  listener.mockClear()
  await ready
  expect(listener).not.toHaveBeenCalled()
  expect(viewport.querySelector('.slides')).toBeNull()
})
