// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { RevealAdapter } from '../src/adapters/RevealAdapter'
import { resolveDimensions } from '../src/core/presentation'
import type { EngineDisplayConfig } from '../src/core/presentation'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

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
  viewport = document.createElement('div'),
) {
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

function watchWindowListeners() {
  const add = window.addEventListener
  const added = vi.spyOn(window, 'addEventListener')
  const load = new Promise<EventListenerOrEventListenerObject>((resolve) => {
    added.mockImplementation((type, listener, options) => {
      add.call(window, type, listener, options)
      if (type === 'load') resolve(listener)
    })
  })
  const removed = vi.spyOn(window, 'removeEventListener')
  const callbacks = (type: string) =>
    added.mock.calls
      .filter(([name, , options]) => name === type && options === false)
      .map(([, listener]) => listener)
  return { load, removed, callbacks }
}

test('the adapter clamps initialization, emits actual changes and releases the deck', async () => {
  const windowListeners = watchWindowListeners()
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
  engine.destroy()
  for (const type of ['load', 'resize']) {
    const callbacks = windowListeners.callbacks(type)
    expect(callbacks).not.toHaveLength(0)
    for (const callback of callbacks)
      expect(windowListeners.removed).toHaveBeenCalledWith(
        type,
        callback,
        false,
      )
  }
  expect(viewport.querySelector('.controls')).toBeNull()
  expect(engine.getState().isReady).toBe(false)
})

test('disposing before the async import resolves prevents startup', async () => {
  const windowListeners = watchWindowListeners()
  const { viewport, engine, listener, ready } = setup()
  const before = viewport.outerHTML
  const slide = viewport.querySelector('section')!
  engine.destroy()
  engine.destroy()
  expect(viewport.outerHTML).toBe(before)
  slide.setAttribute('aria-label', 'Changed after disposal')
  const disposed = viewport.outerHTML
  listener.mockClear()
  await ready
  expect(listener).not.toHaveBeenCalled()
  expect(windowListeners.callbacks('load')).toHaveLength(0)
  expect(Object.hasOwn(slide, 'querySelector')).toBe(false)
  expect(viewport.outerHTML).toBe(disposed)
})

test('destroying before native startup removes the actual Reveal load and ready listeners', async () => {
  const { load, removed, callbacks } = watchWindowListeners()
  const viewport = document.createElement('div')
  const addedToViewport = vi.spyOn(viewport, 'addEventListener')
  const removedFromViewport = vi.spyOn(viewport, 'removeEventListener')
  const { engine, listener, ready } = setup(undefined, undefined, viewport)
  const layout = await load
  expect(viewport.classList.contains('reveal-viewport')).toBe(true)
  expect(viewport.querySelector('.backgrounds')).toBeNull()
  expect(engine.getState().isReady).toBe(false)
  expect(removed).not.toHaveBeenCalledWith('load', layout, false)

  engine.destroy()
  engine.destroy()
  expect(removed).toHaveBeenCalledWith('load', layout, false)
  const readyListener = addedToViewport.mock.calls.find(
    ([type]) => type === 'ready',
  )?.[1]
  expect(readyListener).toBeTypeOf('function')
  expect(removedFromViewport).toHaveBeenCalledWith('ready', readyListener, true)
  expect(viewport.hasAttribute('data-ramis-deck')).toBe(false)
  expect(viewport.classList.contains('reveal-viewport')).toBe(false)
  listener.mockClear()
  const snapshot = viewport.outerHTML
  window.dispatchEvent(new Event('load'))
  await ready
  expect(callbacks('resize')).toHaveLength(0)
  expect(viewport.outerHTML).toBe(snapshot)
  expect(listener).not.toHaveBeenCalled()
})

test('disposal during load registration also prevents a later ready subscription', async () => {
  const viewport = document.createElement('div')
  const addedToViewport = vi.spyOn(viewport, 'addEventListener')
  const add = window.addEventListener
  const removed = vi.spyOn(window, 'removeEventListener')
  const { engine, ready } = setup(undefined, undefined, viewport)
  let layout: EventListenerOrEventListenerObject | undefined
  vi.spyOn(window, 'addEventListener').mockImplementation(
    (type, listener, options) => {
      add.call(window, type, listener, options)
      if (type !== 'load') return
      layout = listener
      engine.destroy()
    },
  )

  await ready
  expect(layout).toBeTypeOf('function')
  expect(removed).toHaveBeenCalledWith('load', layout, false)
  expect(addedToViewport.mock.calls.some(([type]) => type === 'ready')).toBe(
    false,
  )
  expect(viewport.querySelector('.backgrounds')).toBeNull()
})

test('disposal consumes the queued native ready task and permits remounting', async () => {
  vi.useFakeTimers()
  const viewport = document.createElement('div')
  const started = new Promise<void>((resolve) => {
    viewport.addEventListener('sync', () => resolve(), { once: true })
  })
  const nativeReady = vi.fn()
  viewport.addEventListener('ready', nativeReady)
  const first = setup(undefined, undefined, viewport)
  await started
  expect(viewport.querySelector('.backgrounds')).not.toBeNull()
  expect(first.engine.getState().isReady).toBe(false)
  first.engine.destroy()
  await first.ready
  const changed = vi.fn()
  const observer = new MutationObserver(changed)
  observer.observe(viewport, { attributes: true, subtree: true })
  try {
    await vi.runOnlyPendingTimersAsync()
    expect(changed).not.toHaveBeenCalled()
    expect(nativeReady).not.toHaveBeenCalled()
    expect(viewport.classList.contains('ready')).toBe(false)
    expect(Object.hasOwn(viewport, 'dispatchEvent')).toBe(false)
    expect(Object.hasOwn(viewport.classList, 'add')).toBe(false)
  } finally {
    observer.disconnect()
  }
  vi.useRealTimers()
  const second = setup(undefined, undefined, viewport)
  try {
    await second.ready
    expect(nativeReady).toHaveBeenCalledTimes(1)
    expect(second.engine.getState()).toMatchObject({
      isReady: true,
      currentIndex: 2,
    })
    expect(first.listener).toHaveBeenCalledTimes(1)
  } finally {
    second.engine.destroy()
  }
})

test('a native initialization failure cleans up resources acquired before the throw', async () => {
  const { load, removed } = watchWindowListeners()
  const motion = new EventTarget()
  const addMotion = vi.spyOn(motion, 'addEventListener')
  const removeMotion = vi.spyOn(motion, 'removeEventListener')
  vi.stubGlobal('matchMedia', () => motion)
  const url = window.location.href
  window.history.replaceState(null, '', '?plugins=false')
  try {
    const { engine, ready, viewport, listener } = setup()
    await expect(ready).rejects.toThrow(TypeError)
    expect(removed).toHaveBeenCalledWith('load', await load, false)
    const motionListener = addMotion.mock.calls[0][1]
    expect(removeMotion).toHaveBeenCalledWith('change', motionListener)
    expect(viewport.hasAttribute('data-ramis-deck')).toBe(false)
    expect(viewport.classList.contains('reveal-viewport')).toBe(false)
    expect(Object.hasOwn(viewport, 'querySelectorAll')).toBe(false)
    expect(engine.getState()).toMatchObject({ isReady: false, totalSlides: 0 })
    engine.destroy()
    expect(removeMotion).toHaveBeenCalledTimes(1)
    const snapshot = viewport.outerHTML
    motion.dispatchEvent(new Event('change'))
    window.dispatchEvent(new Event('load'))
    await Promise.resolve()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(viewport.outerHTML).toBe(snapshot)
  } finally {
    window.history.replaceState(null, '', url)
    vi.unstubAllGlobals()
  }
})

test('disposing one concurrently initialized deck leaves the other load listener and navigation intact', async () => {
  const { load, callbacks, removed } = watchWindowListeners()
  const first = setup()
  const second = setup()
  try {
    const firstLayout = await load
    first.engine.destroy()
    await Promise.all([first.ready, second.ready])
    const layouts = callbacks('load')
    expect(layouts).toHaveLength(2)
    expect(layouts[0]).toBe(firstLayout)
    expect(removed).toHaveBeenCalledWith('load', firstLayout, false)
    expect(removed).not.toHaveBeenCalledWith('load', layouts[1], false)
    expect(first.viewport.classList.contains('ready')).toBe(false)
    expect(second.viewport.classList.contains('ready')).toBe(true)
    window.dispatchEvent(new Event('load'))
    second.engine.previous()
    expect(second.engine.getState().currentIndex).toBe(1)
    expect(first.listener).toHaveBeenCalledTimes(1)
  } finally {
    first.engine.destroy()
    second.engine.destroy()
  }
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

test('native progress seeks across the visible bar and synchronizes its accessible value', async () => {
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
      expect(progress.getAttribute('aria-valuenow')).toBe(
        String(currentIndex + 1),
      )
    }

    progress.getBoundingClientRect = () => new DOMRect(65, 95, 120, 5)
    fill.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 141 }))
    expect(engine.getState().currentIndex).toBe(1)
    expect(progress.getAttribute('aria-valuetext')).toBe('Slide 2 of 3')
  } finally {
    engine.destroy()
  }
})
