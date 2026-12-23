import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { argv, execPath, exit, stdout } from 'node:process'
import { setTimeout } from 'node:timers/promises'
import { JSDOM } from 'jsdom'
import React, {
  createElement as h,
  StrictMode,
  useEffect,
  useState,
} from 'react'
import { usePlugin } from 'ramisjs/plugins'

let loads = 0
let disposals = 0
const plugin = {
  id: 'packed-fixture',
  async load() {
    loads++
    let context
    return {
      message: 'Plugin ready',
      initialize(value) {
        context = value
      },
      refresh() {
        context.invalidate()
      },
      dispose() {
        assert.equal(context.signal.aborted, true)
        disposals++
      },
    }
  },
}

function PluginStatus() {
  const instance = usePlugin(plugin)
  useEffect(() => instance?.refresh(), [instance])
  return h(
    'p',
    { 'data-plugin-status': '' },
    instance?.message ?? 'Plugin pending',
  )
}

function Counter() {
  const [count, setCount] = useState(0)
  return h(
    'button',
    { 'data-counter': '', onClick: () => setCount(count + 1) },
    count,
  )
}

function scene(ramis) {
  const {
    Box,
    Carousel,
    CarouselItem,
    Column,
    DetailPanel,
    Grid,
    InfoTrigger,
    Presentation,
    Row,
    Slide,
    Spacer,
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
    usePresentation,
  } = ramis

  function Navigation() {
    const { isReady, currentIndex, next } = usePresentation()
    return h(
      'button',
      { 'data-navigation': '', onClick: next },
      isReady ? currentIndex : 'Preparing',
    )
  }

  return h(
    StrictMode,
    null,
    h(
      Presentation,
      {
        fullPage: true,
        plugins: [plugin],
        showToolbar: false,
        controls: h(Navigation),
        keyboardShortcuts: { next: 'J' },
        slideDefaults: {
          align: 'left',
          valign: 'center',
          padding: 80,
          gap: '1em',
          background: { color: 'white' },
        },
        typography: { fontSize: 42, p: { margin: 0 }, h2: { fontSize: 72 } },
      },
      h(
        Slide,
        {
          title: 'First slide',
          typography: { h2: { color: 'navy' } },
        },
        h(
          Column,
          { 'data-layout-column': '', grow: 1, gap: '1em' },
          h(
            Row,
            { valign: 'center' },
            h(Box, { padding: 8 }, h('h2', null, 'Review status')),
            h(Spacer, { size: 16 }),
            h(InfoTrigger, { target: 'details' }, 'Open details'),
          ),
          h(DetailPanel, { id: 'details', title: 'Details' }, 'Detail content'),
          h(PluginStatus),
          h(
            Grid,
            { columns: 2 },
            h(
              Tabs,
              { defaultValue: 'current' },
              h(
                TabsList,
                { 'aria-label': 'Example' },
                h(TabsTrigger, { value: 'current' }, 'Current'),
              ),
              h(TabsContent, { value: 'current' }, 'Active tab content'),
            ),
          ),
        ),
      ),
      h(
        Slide,
        { title: 'Second slide' },
        'Second slide content',
        h(
          Carousel,
          { 'aria-label': 'Initially inactive gallery', autoplay: false },
          h(CarouselItem, null, h(Counter)),
          h(CarouselItem, null, 'Second item'),
        ),
      ),
    ),
    h(
      Carousel,
      { 'aria-label': 'Packed gallery', variant: 'overlay', autoplay: false },
      h(CarouselItem, { caption: 'First caption' }, h(Counter)),
      h(CarouselItem, null, 'Second item'),
    ),
  )
}

if (argv.includes('--server')) {
  assert.equal(typeof globalThis.document, 'undefined')
  const ramis = await import('ramisjs')
  const { renderToString } = await import('react-dom/server')
  stdout.write(renderToString(scene(ramis)))
  assert.equal(loads, 0)
} else {
  const server = spawnSync(
    execPath,
    [fileURLToPath(import.meta.url), '--server'],
    {
      encoding: 'utf8',
    },
  )
  if (server.error) throw server.error
  assert.equal(server.stderr, '', 'Development SSR emitted diagnostics')
  assert.equal(server.status, 0)
  for (const text of [
    'First caption',
    'Second slide content',
    'Active tab content',
    'Plugin pending',
  ])
    assert.ok(server.stdout.includes(text), `SSR missing "${text}"`)

  const { window } = new JSDOM(`<main id="root">${server.stdout}</main>`, {
    pretendToBeVisual: true,
  })
  globalThis.window = window
  for (const name of [
    'document',
    'location',
    'HTMLElement',
    'Element',
    'Node',
    'CustomEvent',
    'MutationObserver',
    'getComputedStyle',
    'requestAnimationFrame',
    'cancelAnimationFrame',
  ])
    globalThis[name] = window[name]
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  globalThis.IntersectionObserver = class {
    observe() {}
    disconnect() {}
  }
  Object.defineProperties(window.HTMLElement.prototype, {
    offsetWidth: { get: () => 300 },
    offsetHeight: { get: () => 100 },
    offsetLeft: {
      get() {
        return this.matches('.ramis-carousel-slide')
          ? Array.from(this.parentElement.children).indexOf(this) * 300
          : 0
      },
    },
  })

  // Import the client bundle in its own environment, as in a real hydration.
  const ramis = await import('ramisjs')
  const { hydrateRoot } = await import('react-dom/client')
  const act = React.act ?? (await import('react-dom/test-utils')).act
  const container = window.document.getElementById('root')
  const viewport = container.querySelector('.ramis-viewport')
  const pluginStatus = container.querySelector('[data-plugin-status]')
  const slideContent = container.querySelector('[data-ramis-layout]')
  const layoutColumn = slideContent.querySelector('[data-layout-column]')
  assert.equal(
    viewport.parentElement.hasAttribute('data-ramis-full-page'),
    true,
  )
  assert.equal(slideContent.getAttribute('data-ramis-layout'), 'left')
  assert.equal(slideContent.hasAttribute('data-ramis-typography'), true)
  assert.equal(
    slideContent.parentElement.getAttribute('data-background-color'),
    'white',
  )
  assert.equal(
    slideContent.style.getPropertyValue('--ramis-typography-h2-font-size'),
    '72px',
  )
  assert.equal(
    slideContent.style.getPropertyValue('--ramis-typography-h2-color'),
    'navy',
  )
  assert.equal(layoutColumn.style.gap, '1em')
  assert.equal(
    layoutColumn.querySelector('[data-ramis-spacer]').style.flexBasis,
    '16px',
  )
  assert.equal(
    slideContent.style.getPropertyValue('--ramis-slide-layout-padding'),
    '80px',
  )
  const region = container.querySelector('[aria-label="Packed gallery"]')
  const counter = region.querySelector('[data-counter]')
  const inactive = container.querySelector(
    '[aria-label="Initially inactive gallery"]',
  )
  const inactiveNext = inactive.querySelector('button[aria-label="Next item"]')
  const navigation = container.querySelector('[data-navigation]')
  const controls = navigation.parentElement
  const recoverableErrors = []
  let root
  try {
    await act(async () => {
      root = hydrateRoot(container, scene(ramis), {
        onRecoverableError: (error) => recoverableErrors.push(error),
      })
    })
    for (
      let attempt = 0;
      (navigation.textContent === 'Preparing' ||
        pluginStatus.textContent === 'Plugin pending') &&
      attempt < 50;
      attempt++
    )
      await act(() => setTimeout(10))

    assert.deepEqual(recoverableErrors, [])
    assert.equal(loads, 1)
    assert.equal(container.querySelector('[data-plugin-status]'), pluginStatus)
    assert.equal(pluginStatus.textContent, 'Plugin ready')
    assert.equal(container.querySelector('.ramis-viewport'), viewport)
    assert.equal(
      viewport.querySelector('.present > [data-ramis-layout]'),
      slideContent,
    )
    assert.equal(
      slideContent.querySelector('[data-layout-column]'),
      layoutColumn,
    )
    assert.equal(
      container.querySelector('[aria-label="Packed gallery"]'),
      region,
    )
    assert.equal(region.querySelector('[data-counter]'), counter)
    assert.equal(container.querySelector('[data-navigation]'), navigation)
    assert.equal(navigation.parentElement, controls)
    assert.equal(controls.previousElementSibling, viewport)
    assert.equal(navigation.textContent, '0')
    assert.equal(inactiveNext.disabled, true)
    assert.equal(counter.textContent, '0')
    await act(async () => counter.click())
    assert.equal(counter.textContent, '1')
    const nextItem = region.querySelector('button[aria-label="Next item"]')
    assert.equal(nextItem.disabled, false)
    await act(async () => nextItem.click())
    assert.equal(
      region
        .querySelector('.ramis-carousel-slide[aria-label="2 of 2"]')
        .getAttribute('aria-hidden'),
      null,
    )
    await act(async () => navigation.click())
    assert.equal(navigation.textContent, '1')
    assert.equal(
      container.querySelector('[aria-label="Initially inactive gallery"]'),
      inactive,
    )
    assert.equal(inactiveNext.disabled, false)
    async function pressKey(key, expectedIndex) {
      await act(async () => {
        const event = new window.KeyboardEvent('keydown', {
          key,
          bubbles: true,
          cancelable: true,
        })
        assert.equal(viewport.parentElement.dispatchEvent(event), false)
      })
      assert.equal(navigation.textContent, expectedIndex)
    }
    await pressKey('ArrowLeft', '0')
    await pressKey('j', '1')
  } finally {
    await act(async () => root?.unmount())
    window.close()
  }
  assert.equal(viewport.hasAttribute('data-ramis-deck'), false)
  assert.equal(disposals, 1)
  // Reveal 6.0.2 retains a Node interval after destroying the deck.
  exit(0)
}
