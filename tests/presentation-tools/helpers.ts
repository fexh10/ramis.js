import { fireEvent, waitFor, within } from '@testing-library/react'
import { expect } from 'vitest'

export async function ready(container: HTMLElement) {
  const root = container.querySelector<HTMLElement>('.ramis-root')!
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  return root
}

export const surfaceOf = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('.ramis-annotation-surface')!
export const canvasOf = (root: HTMLElement) =>
  surfaceOf(root).querySelector('canvas')!
export const button = (root: HTMLElement, name: string) =>
  within(root).getByRole('button', { name })
export const key = (root: Element, value: string, extra?: KeyboardEventInit) =>
  fireEvent.keyDown(root, { key: value, ...extra })

export function pointer(
  layer: HTMLElement,
  name: 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerCancel',
  x: number,
  y: number,
  pointerType = 'pen',
  pointerId = 1,
  extra?: PointerEventInit,
) {
  fireEvent[name](layer, {
    pointerId,
    pointerType,
    isPrimary: true,
    clientX: x,
    clientY: y,
    button: 0,
    buttons: name === 'pointerDown' || name === 'pointerMove' ? 1 : 0,
    ...extra,
  })
}

export function changeFullscreen(element: HTMLElement | null) {
  Object.defineProperty(document, 'fullscreenElement', {
    configurable: true,
    value: element,
  })
  fireEvent(document, new Event('fullscreenchange'))
}

export function draw(layer: HTMLElement, pointerType = 'pen') {
  pointer(layer, 'pointerDown', 300, 200, pointerType)
  pointer(layer, 'pointerMove', 500, 200, pointerType)
  pointer(layer, 'pointerUp', 700, 200, pointerType)
}
