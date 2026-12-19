// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { RevealAdapter } from '../src/adapters/RevealAdapter'
import { resolveDimensions } from '../src/core/presentation'
import type { EngineDisplayConfig } from '../src/core/presentation'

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

function setup(
  display: EngineDisplayConfig = { slideNumber: false, progress: false },
  slides = '<section data-ramis-slide="a"></section><section data-ramis-slide="b"></section><section data-ramis-slide="c"></section>',
) {
  const viewport = document.createElement('div')
  viewport.innerHTML = '<div>' + slides + '</div>'
  const engine = new RevealAdapter()
  const listener = vi.fn()
  const unsubscribe = engine.subscribe(listener)
  const ready = engine.initialize(viewport, {
    aspectRatio: '4:3',
    initialSlide: 10,
    transition: 'fade',
    transitionSpeed: 'default',
    ...display,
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
  expect(listener).toHaveBeenCalledWith(
    expect.objectContaining({
      currentIndex: 2,
      totalSlides: 3,
      isReady: true,
      canPrevious: true,
      canNext: false,
      fragmentRevision: 0,
    }),
  )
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

test.each(['h.v', 'h/v'] as const)(
  'Reveal renders %s with only horizontal indices for Ramis slides',
  async (slideNumber) => {
    const { viewport, engine, ready } = setup(
      { slideNumber, progress: false },
      '<section data-ramis-slide="a"></section><section data-ramis-slide="b"><section></section><section></section></section>',
    )

    try {
      await ready
      engine.goTo(0)
      expect(viewport.querySelector('.slide-number-a')?.textContent).toBe('1')
      expect(viewport.querySelector('.slide-number-delimiter')).toBeNull()
      engine.goTo(1)
      expect(viewport.querySelector('.slide-number-a')?.textContent).toBe('2')
      expect(viewport.querySelector('.slide-number-delimiter')).toBeNull()
      expect(engine.getState().totalSlides).toBe(2)
    } finally {
      engine.destroy()
    }
  },
)

test('native progress seeks across the visible bar inside an offset viewport', async () => {
  const { viewport, engine, ready } = setup({
    slideNumber: false,
    progress: true,
  })
  Object.defineProperty(viewport, 'offsetWidth', { value: 300 })
  viewport.getBoundingClientRect = () => new DOMRect(50, 0, 150, 100)

  try {
    await ready
    const progress = viewport.querySelector<HTMLElement>('.progress')!
    const fill = progress.querySelector('span')!
    progress.getBoundingClientRect = () => new DOMRect(80, 95, 90, 5)

    for (const [clientX, currentIndex, scale] of [
      [108, 0, 0],
      [125, 1, 0.5],
      [141, 2, 1],
      [170, 2, 1],
    ]) {
      fill.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX }))
      expect(engine.getState().currentIndex).toBe(currentIndex)
      expect(fill.style.transform).toBe(`scaleX(${scale})`)
    }

    progress.getBoundingClientRect = () => new DOMRect(65, 95, 120, 5)
    fill.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 141 }))
    expect(engine.getState().currentIndex).toBe(1)
  } finally {
    engine.destroy()
  }
})
