import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act, createElement, useState } from 'react'
import { renderToString } from 'react-dom/server'
import { Carousel, CarouselItem } from 'ramisjs'

function Counter() {
  const [count, setCount] = useState(0)
  return createElement('button', { onClick: () => setCount(count + 1) }, count)
}

const element = createElement(
  Carousel,
  { 'aria-label': 'Packed gallery', variant: 'overlay' },
  createElement(
    CarouselItem,
    { caption: 'First caption' },
    createElement(Counter),
  ),
  createElement(CarouselItem, null, 'Second slide'),
)
assert.equal(typeof globalThis.document, 'undefined')
const markup = renderToString(element)
assert.match(markup, /First caption/)
assert.match(markup, /Second slide/)
const { window } = new JSDOM(`<main id="root">${markup}</main>`, {
  pretendToBeVisual: true,
})
globalThis.window = window
globalThis.document = window.document
globalThis.IS_REACT_ACT_ENVIRONMENT = true

const { hydrateRoot } = await import('react-dom/client')
const container = window.document.getElementById('root')
const region = container.querySelector('[aria-label="Packed gallery"]')
const counter = region.querySelector('.ramis-carousel-item > button')
const recoverableErrors = []
let root
try {
  await act(async () => {
    root = hydrateRoot(container, element, {
      onRecoverableError: (error) => recoverableErrors.push(error),
    })
  })
  assert.deepEqual(recoverableErrors, [])
  assert.equal(container.querySelector('[aria-label="Packed gallery"]'), region)
  assert.equal(counter.textContent, '0')
  await act(async () => counter.click())
  assert.equal(counter.textContent, '1')
} finally {
  await act(async () => root?.unmount())
  window.close()
}
