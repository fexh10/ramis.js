// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { StrictMode } from 'react'
import { DetailPanel, Fragment, InfoTrigger, Presentation, Slide } from '../src'
import type { PresentationToolsOptions } from '../src'
import { RevealAdapter } from '../src/adapters/RevealAdapter'

function contextMock() {
  const context = {
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(() => {
      opacities.push(context.globalAlpha)
      strokes.push({ color: context.strokeStyle, width: context.lineWidth })
    }),
    clearRect: vi.fn(),
    setTransform: vi.fn(),
    globalAlpha: 1,
    strokeStyle: '',
    lineWidth: 0,
  }
  const opacities: number[] = []
  const strokes: { color: string; width: number }[] = []
  return { context, opacities, strokes }
}

let contexts: WeakMap<HTMLCanvasElement, ReturnType<typeof contextMock>>
let scale: number
const click = vi.fn()

beforeEach(() => {
  scale = 1
  contexts = new WeakMap()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    function (this: HTMLCanvasElement) {
      const layer = contextMock()
      contexts.set(this, layer)
      return layer.context as unknown as CanvasRenderingContext2D
    },
  )
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      if (this.matches('.ramis-canvas,.ramis-annotation-surface'))
        return new DOMRect(100, 50, 800 * scale, 450 * scale)
      return new DOMRect(0, 0, 1000 * scale, 650 * scale)
    },
  )
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.clearAllMocks()
  vi.useRealTimers()
  Reflect.deleteProperty(document, 'fullscreenElement')
})

function Deck({ tools }: { tools?: PresentationToolsOptions }) {
  return (
    <Presentation tools={tools}>
      <Slide id="one" title="First">
        <p>Slide copy</p>
        <button onClick={click}>Interactive content</button>
        <input aria-label="Slide notes" />
        <InfoTrigger target="detail" />
        <DetailPanel id="detail" title="Details">
          <input aria-label="Panel notes" />
          <button onClick={click}>Panel action</button>
        </DetailPanel>
      </Slide>
      <Slide id="two" title="Second" />
    </Presentation>
  )
}

async function ready(container: HTMLElement) {
  const root = container.querySelector<HTMLElement>('.ramis-root')!
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  return root
}

const surfaceOf = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('.ramis-annotation-surface')!
const canvasOf = (root: HTMLElement) => surfaceOf(root).querySelector('canvas')!
const button = (root: HTMLElement, name: string) =>
  within(root).getByRole('button', { name })
const key = (root: Element, value: string, extra?: KeyboardEventInit) =>
  fireEvent.keyDown(root, { key: value, ...extra })

function pointer(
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
function changeFullscreen(element: HTMLElement | null) {
  Object.defineProperty(document, 'fullscreenElement', {
    configurable: true,
    value: element,
  })
  fireEvent(document, new Event('fullscreenchange'))
}
function draw(layer: HTMLElement, pointerType = 'pen') {
  pointer(layer, 'pointerDown', 300, 200, pointerType)
  pointer(layer, 'pointerMove', 500, 200, pointerType)
  pointer(layer, 'pointerUp', 700, 200, pointerType)
}

test.each(['embedded', 'fullscreen'])(
  'tools visibility and settings leave the %s presentation layout alone',
  async (mode) => {
    const layout = vi.spyOn(RevealAdapter.prototype, 'layout')
    const { container } = render(<Deck />)
    const root = await ready(container)
    if (mode === 'fullscreen') {
      changeFullscreen(root)
      key(root, 'n')
    }
    const viewport = root.querySelector('.ramis-viewport')!
    const slide = viewport.querySelector('.ramis-canvas')!
    const slideStyle = slide.getAttribute('style')
    const surface = surfaceOf(root)
    const surfaceStyle = surface.getAttribute('style')
    key(root, 'p')
    draw(surface)
    const canvas = canvasOf(root)
    const laser = surface.querySelectorAll('canvas')[2]
    const { context } = contexts.get(canvas)!
    layout.mockClear()

    key(root, 't')
    const panel = within(root).getByRole('group', {
      name: 'Presentation tools',
    })
    expect(panel.parentElement).toBe(root)
    expect(button(root, 'Undo annotation')).toBeEnabled()
    fireEvent.click(button(root, 'Pen color preset: Red'))
    fireEvent.change(within(panel).getByLabelText('Pen thickness'), {
      target: { value: '10' },
    })
    fireEvent.click(button(root, 'Highlighter'))
    fireEvent.click(button(root, 'Eraser'))
    fireEvent.click(button(root, 'Laser pointer'))
    expect(context.moveTo).toHaveBeenLastCalledWith(200, 150)
    const redrawCount = context.clearRect.mock.calls.length

    fireEvent.click(button(root, 'Close presentation tools'))
    expect(panel).toHaveAttribute('data-exiting')
    expect(panel).toHaveAttribute('inert')
    expect(button(root, 'Toggle presentation tools')).toHaveFocus()
    fireEvent.click(button(root, 'Toggle presentation tools'))
    expect(panel).not.toHaveAttribute('inert')
    expect(button(root, 'Undo annotation')).toBeEnabled()
    expect(root.firstElementChild).toBe(viewport)
    expect(slide).toHaveAttribute('style', slideStyle)
    expect(surface).toHaveAttribute('style', surfaceStyle)
    expect(canvasOf(root)).toBe(canvas)
    expect(surfaceOf(root).querySelectorAll('canvas')[2]).toBe(laser)
    expect(context.clearRect).toHaveBeenCalledTimes(redrawCount)
    expect(layout).not.toHaveBeenCalled()
  },
)

test('pointer defaults to pass-through, tool shortcuts are scoped and inputs retain native shortcuts', async () => {
  const { container } = render(
    <>
      <Deck />
      <Deck />
    </>,
  )
  const [first, second] = Array.from(container.children) as HTMLElement[]
  await waitFor(() => expect(second).toHaveAttribute('aria-busy', 'false'))
  key(first, 't')
  key(second, 't')
  expect(button(first, 'Pointer')).toHaveAttribute('aria-pressed', 'true')
  expect(surfaceOf(first)).toHaveAttribute('data-tool', 'pointer')
  fireEvent.click(button(first, 'Interactive content'))
  expect(click).toHaveBeenCalledOnce()
  expect(HTMLCanvasElement.prototype.getContext).not.toHaveBeenCalled()
  for (const [letter, name] of [
    ['L', 'Laser pointer'],
    ['p', 'Pen'],
    ['H', 'Highlighter'],
    ['e', 'Eraser'],
    ['v', 'Pointer'],
  ]) {
    expect(key(first, letter)).toBe(false)
    expect(button(first, name)).toHaveAttribute('aria-pressed', 'true')
    if (name !== 'Pointer')
      expect(button(second, name)).toHaveAttribute('aria-pressed', 'false')
  }
  const input = within(first).getByLabelText('Slide notes')
  expect(key(button(first, 'Interactive content'), 'p')).toBe(true)
  expect(key(within(first).getByText('Slide copy'), 'p')).toBe(false)
  expect(button(first, 'Pen')).toHaveAttribute('aria-pressed', 'true')
  key(first, 'v')
  expect(key(input, 'p')).toBe(true)
  expect(key(input, 'z', { ctrlKey: true })).toBe(true)
  expect(key(first, 't', { repeat: true })).toBe(true)
  expect(button(first, 'Pointer')).toHaveAttribute('aria-pressed', 'true')
  const handled = new KeyboardEvent('keydown', {
    key: 'p',
    bubbles: true,
    cancelable: true,
  })
  handled.preventDefault()
  fireEvent(first, handled)
  expect(button(first, 'Pointer')).toHaveAttribute('aria-pressed', 'true')
  expect(key(first, 'z', { metaKey: true })).toBe(true)
  key(first, 't')
  expect(within(first).queryByRole('button', { name: 'Pen' })).toBeNull()
})

test('pen, highlighter, grouped erasing, undo, redo and clear work per slide', async () => {
  const { container } = render(<Deck />)
  const root = await ready(container)
  const surface = surfaceOf(root)
  key(root, 't')
  const undo = button(root, 'Undo annotation')
  const redo = button(root, 'Redo annotation')
  const clear = button(root, 'Clear slide annotations')
  expect(undo).toBeDisabled()
  expect(clear).toBeDisabled()

  fireEvent.click(button(root, 'Pen'))
  fireEvent.change(within(root).getByLabelText('Pen custom color'), {
    target: { value: '#ff00aa' },
  })
  fireEvent.change(within(root).getByLabelText('Pen thickness'), {
    target: { value: '10' },
  })
  draw(surface)
  const { context, opacities } = contexts.get(canvasOf(root))!
  expect(context).toHaveProperty('strokeStyle', '#ff00aa')
  expect(context).toHaveProperty('lineWidth', 4.5)
  expect(context.moveTo).toHaveBeenCalledWith(200, 150)
  expect(context.lineTo).toHaveBeenCalledWith(600, 150)
  expect(undo).toBeEnabled()

  key(root, 'h')
  expect(within(root).queryByLabelText('Pen custom color')).toBeNull()
  expect(within(root).getByLabelText('Highlighter custom color')).toHaveValue(
    '#ffe14d',
  )
  draw(surface, 'touch')
  expect(opacities.at(-1)).toBeCloseTo(0.36)
  expect(context).toHaveProperty('lineWidth', 12.6)
  expect(key(root, 'z', { metaKey: true })).toBe(false)
  expect(redo).toBeEnabled()
  expect(key(root, 'Z', { ctrlKey: true, shiftKey: true })).toBe(false)
  expect(redo).toBeDisabled()

  fireEvent.click(button(root, 'Next slide'))
  expect(undo).toBeDisabled()
  expect(clear).toBeDisabled()
  key(root, 'p')
  draw(surface, 'mouse')
  expect(undo).toBeEnabled()
  fireEvent.click(button(root, 'Previous slide'))
  expect(undo).toBeEnabled()
  fireEvent.click(button(root, 'Eraser'))
  expect(within(root).getByLabelText('Eraser size')).toBeInTheDocument()
  pointer(surface, 'pointerDown', 400, 100)
  pointer(surface, 'pointerMove', 400, 300)
  pointer(surface, 'pointerUp', 400, 320)
  expect(clear).toBeDisabled()
  fireEvent.click(undo)
  expect(clear).toBeEnabled()
  expect(opacities.at(-1)).toBeCloseTo(0.36)
  fireEvent.click(redo)
  expect(clear).toBeDisabled()
  fireEvent.click(undo)
  fireEvent.click(clear)
  expect(redo).toBeDisabled()
  expect(clear).toBeDisabled()
  fireEvent.click(undo)
  expect(clear).toBeEnabled()
  fireEvent.click(button(root, 'Next slide'))
  expect(clear).toBeEnabled()
  expect(redo).toBeDisabled()
})

test('coalesced input, pointer capture and cancellation do not leave partial operations', async () => {
  const { container } = render(<Deck />)
  const root = await ready(container)
  const surface = surfaceOf(root)
  vi.spyOn(surface, 'setPointerCapture').mockImplementation(() => {})
  vi.spyOn(surface, 'hasPointerCapture').mockReturnValue(true)
  vi.spyOn(surface, 'releasePointerCapture').mockImplementation(() => {})
  key(root, 't')
  key(root, 'p')
  pointer(surface, 'pointerDown', 300, 200)
  pointer(surface, 'pointerMove', 360, 225, 'touch', 5)
  pointer(surface, 'pointerCancel', 390, 240)
  expect(button(root, 'Undo annotation')).toBeDisabled()
  expect(surface.releasePointerCapture).toHaveBeenCalledWith(1)
  expect(contexts.get(canvasOf(root))).toBeUndefined()

  pointer(surface, 'pointerDown', 300, 200)
  const move = new PointerEvent('pointermove', {
    bubbles: true,
    pointerId: 1,
    pointerType: 'pen',
  })
  Object.defineProperty(move, 'getCoalescedEvents', {
    value: () => [
      { clientX: 350, clientY: 210 },
      { clientX: 400, clientY: 220 },
    ],
  })
  fireEvent(surface, move)
  pointer(surface, 'pointerUp', 500, 200)
  expect(surface.setPointerCapture).toHaveBeenCalledWith(1)
  const { context } = contexts.get(canvasOf(root))!
  expect(context.lineTo.mock.calls).toEqual([
    [250, 160],
    [300, 170],
    [400, 150],
  ])
  key(root, 'e')
  pointer(surface, 'pointerDown', 400, 220)
  pointer(surface, 'pointerCancel', 400, 220)
  expect(button(root, 'Clear slide annotations')).toBeEnabled()
  fireEvent.click(button(root, 'Undo annotation'))
  expect(button(root, 'Clear slide annotations')).toBeDisabled()
})

test('the backing buffer follows DPR while committed geometry follows the viewport and fullscreen', async () => {
  const { container } = render(<Deck />)
  const root = await ready(container)
  const slide = button(root, 'Interactive content')
  const surface = surfaceOf(root)
  key(root, 'p')
  draw(surface)
  const canvas = canvasOf(root)
  const { context } = contexts.get(canvas)!
  expect(canvas.width).toBe(800)
  vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(2)
  scale = 0.5
  fireEvent(window, new Event('resize'))
  expect(canvas.width).toBe(800)
  expect(context.setTransform).toHaveBeenLastCalledWith(2, 0, 0, 2, 0, 0)
  expect(context.moveTo).toHaveBeenLastCalledWith(100, 75)
  scale = 1.5
  Object.defineProperty(document, 'fullscreenElement', {
    configurable: true,
    value: root,
  })
  fireEvent(document, new Event('fullscreenchange'))
  expect(canvas.width).toBe(2400)
  expect(canvasOf(root)).toBe(canvas)
  expect(context.moveTo).toHaveBeenLastCalledWith(300, 225)
  expect(button(root, 'Interactive content')).toBe(slide)
})

test('laser accepts only a primary gesture, draws connected samples, and clears on tool or slide changes', async () => {
  const { container } = render(
    <Deck tools={{ laser: { color: '#112233', thickness: 12 } }} />,
  )
  const root = await ready(container)
  vi.useFakeTimers()
  const surface = surfaceOf(root)
  key(root, 't')
  key(root, 'l')
  const effects = surface.querySelectorAll('canvas')[2]
  pointer(surface, 'pointerMove', 400, 200, 'mouse')
  pointer(surface, 'pointerDown', 400, 200, 'mouse', 1, {
    button: 2,
    buttons: 2,
  })
  pointer(surface, 'pointerUp', 460, 200, 'mouse')
  act(() => vi.advanceTimersByTime(20))
  expect(contexts.get(effects)).toBeUndefined()
  pointer(surface, 'pointerDown', 400, 200, 'mouse')
  pointer(surface, 'pointerMove', 420, 230, 'mouse')
  pointer(surface, 'pointerUp', 460, 240, 'mouse')
  act(() => vi.advanceTimersByTime(20))
  const { context, strokes } = contexts.get(effects)!
  expect(context.moveTo).toHaveBeenLastCalledWith(300, 150)
  expect(context.lineTo.mock.calls.slice(-2)).toEqual([
    [320, 180],
    [360, 190],
  ])
  expect(context.arc).not.toHaveBeenCalled()
  expect(strokes.at(-2)).toEqual({ width: 5.4, color: '#112233' })
  expect(strokes.at(-1)?.color).toBe('#ffffff')
  expect(button(root, 'Undo annotation')).toBeDisabled()
  expect(button(root, 'Clear slide annotations')).toBeDisabled()

  pointer(surface, 'pointerDown', 405, 240, 'mouse')
  pointer(surface, 'pointerMove', 440, 230, 'mouse')
  pointer(surface, 'pointerMove', 480, 210, 'mouse', 1, { buttons: 2 })
  act(() => vi.advanceTimersByTime(20))
  expect(context.lineTo).toHaveBeenLastCalledWith(340, 180)

  // Remote desktop mouse input may report the down/up pair with a zero buttons mask.
  pointer(surface, 'pointerDown', 405, 240, 'mouse', 1, { buttons: 0 })
  pointer(surface, 'pointerMove', 440, 230, 'mouse', 1, { buttons: 0 })
  pointer(surface, 'pointerUp', 480, 210, 'mouse')
  act(() => vi.advanceTimersByTime(20))
  expect(context.lineTo.mock.calls.slice(-2)).toEqual([
    [340, 180],
    [380, 160],
  ])

  context.clearRect.mockClear()
  key(root, 'p')
  expect(context.clearRect).toHaveBeenCalled()
  key(root, 'l')
  draw(surface, 'touch')
  act(() => vi.advanceTimersByTime(20))
  context.clearRect.mockClear()
  fireEvent.click(button(root, 'Next slide'))
  expect(context.clearRect).toHaveBeenCalled()
  expect(button(root, 'Undo annotation')).toBeDisabled()
})

test('tool defaults initialize independently and ordinary rerenders, navigation and fullscreen keep selected settings', async () => {
  const { container, rerender } = render(
    <Deck
      tools={{
        laser: {
          color: '#234',
          thickness: 7,
          lingerDuration: 120,
          fadeDuration: 160,
        },
        pen: { color: '#abcdef', thickness: 11 },
        highlighter: { color: '#fedcba', thickness: 16, opacity: 0.3 },
        eraser: { size: 20 },
      }}
    />,
  )
  const root = await ready(container)
  const surface = surfaceOf(root)
  const settings = within(root)
  key(root, 't')
  key(root, 'l')
  expect(settings.getByLabelText('Laser custom color')).toHaveValue('#223344')
  expect(settings.getByLabelText('Laser thickness')).toHaveValue('7')
  fireEvent.click(button(root, 'Laser color preset: White'))
  expect(button(root, 'Laser color preset: White')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(settings.getByLabelText('Laser custom color')).toHaveValue('#ffffff')
  fireEvent.change(settings.getByLabelText('Laser thickness'), {
    target: { value: '12' },
  })
  expect(settings.queryByLabelText('Laser trail')).toBeNull()
  key(root, 'p')
  expect(settings.getByLabelText('Pen custom color')).toHaveValue('#abcdef')
  expect(settings.getByLabelText('Pen thickness')).toHaveValue('11')
  key(root, 'h')
  expect(settings.getByLabelText('Highlighter custom color')).toHaveValue(
    '#fedcba',
  )
  expect(settings.getByLabelText('Highlighter thickness')).toHaveValue('16')
  draw(surface)
  expect(contexts.get(canvasOf(root))?.opacities.at(-1)).toBe(0.3)
  key(root, 'e')
  expect(settings.getByLabelText('Eraser size')).toHaveValue('20')
  rerender(
    <Deck
      tools={{
        laser: { color: '#123456' },
        pen: { thickness: 20 },
        highlighter: { opacity: 0.8 },
      }}
    />,
  )
  key(root, 'l')
  expect(settings.getByLabelText('Laser custom color')).toHaveValue('#ffffff')
  expect(settings.getByLabelText('Laser thickness')).toHaveValue('12')
  fireEvent.click(button(root, 'Next slide'))
  changeFullscreen(root)
  key(root, 't')
  expect(settings.getByLabelText('Laser custom color')).toHaveValue('#ffffff')
  expect(settings.getByLabelText('Laser thickness')).toHaveValue('12')
  changeFullscreen(null)
  expect(settings.getByLabelText('Laser custom color')).toHaveValue('#ffffff')
})

test('history actions leave temporary laser strokes alone', async () => {
  const { container } = render(<Deck />)
  const root = await ready(container)
  const surface = surfaceOf(root)
  key(root, 't')
  key(root, 'p')
  draw(surface)
  key(root, 'l')
  vi.useFakeTimers()
  pointer(surface, 'pointerDown', 300, 200)
  pointer(surface, 'pointerMove', 400, 200)
  act(() => vi.advanceTimersByTime(20))
  const effects = surface.querySelectorAll('canvas')[2]
  const { context } = contexts.get(effects)!
  context.clearRect.mockClear()
  fireEvent.click(button(root, 'Clear slide annotations'))
  fireEvent.click(button(root, 'Undo annotation'))
  expect(context.clearRect).not.toHaveBeenCalled()
  pointer(surface, 'pointerUp', 450, 200)
  act(() => vi.advanceTimersByTime(20))
  expect(context.lineTo).toHaveBeenLastCalledWith(350, 150)
})

test('the labeled native color wheel tracks custom colors separately for each tool', async () => {
  const { container } = render(<Deck />)
  const root = await ready(container)
  key(root, 't')
  const colors = [
    ['l', 'Laser', 'Red', '#7428ac'],
    ['p', 'Pen', 'Blue', '#105c4a'],
    ['h', 'Highlighter', 'Yellow', '#ff52a0'],
  ] as const
  for (const [shortcut, name, preset, color] of colors) {
    key(root, shortcut)
    const palette = within(root).getByRole('group', { name: name + ' colors' })
    const native = within(palette).getByLabelText<HTMLInputElement>(
      name + ' custom color',
    )
    const selectedPreset = button(palette, name + ' color preset: ' + preset)
    const wheel = native.labels![0]
    expect(native).toHaveAttribute('type', 'color')
    expect(wheel).toHaveAttribute('data-ramis-tooltip', 'Custom color')
    expect(wheel).toHaveClass('ramis-custom-color')
    expect(wheel).not.toHaveAttribute('data-selected')
    expect(selectedPreset).toHaveAttribute('aria-pressed', 'true')

    act(() => native.focus())
    expect(native).toHaveFocus()
    fireEvent.change(native, { target: { value: color } })
    expect(wheel).not.toHaveAttribute('style')
    expect(wheel).toHaveAttribute('data-selected')
    expect(wheel.querySelector('.ramis-custom-color-indicator')).toHaveStyle({
      backgroundColor: color,
    })
    expect(selectedPreset).toHaveAttribute('aria-pressed', 'false')
  }
  for (const [shortcut, name, preset, color] of colors) {
    key(root, shortcut)
    const native = within(root).getByLabelText<HTMLInputElement>(
      name + ' custom color',
    )
    expect(native).toHaveValue(color)
    fireEvent.click(button(root, name + ' color preset: ' + preset))
    expect(native.labels![0]).not.toHaveAttribute('data-selected')
  }
})

test('opening a panel discards pending input and resumes the same tool and annotation history', async () => {
  const { container } = render(<Deck />)
  const root = await ready(container)
  key(root, 't')
  key(root, 'p')
  const surface = surfaceOf(root)
  draw(surface)
  pointer(surface, 'pointerDown', 330, 300)
  fireEvent.click(button(root, 'More information'))
  const panel = within(root).getByRole('dialog')
  const notes = within(panel).getByLabelText('Panel notes')
  expect(surface).toHaveAttribute('data-tool', 'pointer')
  expect(surface.closest('[inert]')).toBeInTheDocument()
  pointer(surface, 'pointerUp', 640, 300)
  expect(key(notes, 'e')).toBe(true)
  expect(key(root, 'z', { ctrlKey: true })).toBe(true)
  fireEvent.change(notes, { target: { value: 'Panel text' } })
  expect(notes).toHaveValue('Panel text')
  fireEvent.click(within(panel).getByLabelText('Close details'))
  expect(button(root, 'Pen')).toHaveAttribute('aria-pressed', 'true')
  expect(surface).toHaveAttribute('data-tool', 'pen')
  fireEvent.click(button(root, 'Undo annotation'))
  expect(button(root, 'Clear slide annotations')).toBeDisabled()
})

test('disabled tools have no keyboard actions, toolbar button or canvas resources', async () => {
  const { container, rerender } = render(<Deck tools={{ enabled: false }} />)
  const root = await ready(container)
  for (const shortcut of ['p', 'l', 't', 'e', 'v', 'h'])
    expect(key(root, shortcut)).toBe(true)
  expect(within(root).queryByLabelText('Toggle presentation tools')).toBeNull()
  expect(surfaceOf(root)).toBeNull()
  expect(HTMLCanvasElement.prototype.getContext).not.toHaveBeenCalled()
  expect(button(root, 'Next slide')).toBeEnabled()
  rerender(<Deck />)
  key(root, 't')
  expect(button(root, 'Pointer')).toHaveAttribute('aria-pressed', 'true')
  rerender(<Deck tools={{ enabled: false }} />)
  expect(surfaceOf(root)).toBeNull()
  expect(within(root).queryByLabelText('Presentation tools')).toBeNull()
})

test('annotation layers wait for an incoming slide transition to settle', async () => {
  const { container } = render(<Deck />)
  const root = await ready(container)
  const incoming = root.querySelector('section[aria-label="Second"]')!
  const animation = Object.assign(new EventTarget(), {
    pending: false,
    playState: 'running',
    transitionProperty: 'transform',
  })
  Object.defineProperty(incoming, 'getAnimations', { value: () => [animation] })
  key(root, 't')
  key(root, 'p')
  fireEvent.click(button(root, 'Next slide'))
  const surface = surfaceOf(root)
  expect(surface).toHaveAttribute('data-slide-transition')
  draw(surface)
  expect(button(root, 'Undo annotation')).toBeDisabled()
  act(() => animation.dispatchEvent(new Event('finish')))
  expect(surface).not.toHaveAttribute('data-slide-transition')
  draw(surface)
  expect(button(root, 'Undo annotation')).toBeEnabled()
})

test('keeps the active gesture and annotation history while stepping through fragments', async () => {
  const { container } = render(
    <Presentation>
      <Slide>
        <Fragment>Step one</Fragment>
        <Fragment>Step two</Fragment>
      </Slide>
    </Presentation>,
  )
  const root = await ready(container)
  const surface = surfaceOf(root)
  key(root, 't')
  key(root, 'p')
  pointer(surface, 'pointerDown', 300, 200)
  key(root, 'ArrowRight')
  pointer(surface, 'pointerUp', 700, 200)
  expect(button(root, 'Undo annotation')).toBeEnabled()
  key(root, 'ArrowRight')
  key(root, 'ArrowLeft')
  expect(surfaceOf(root)).toBe(surface)
  expect(button(root, 'Pen')).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(button(root, 'Undo annotation'))
  expect(button(root, 'Redo annotation')).toBeEnabled()
})

test('Strict Mode surface cleanup releases input listeners, DPR subscriptions and animation frames', async () => {
  const media = {
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }
  vi.spyOn(window, 'matchMedia').mockReturnValue(
    media as unknown as MediaQueryList,
  )
  const remove = vi.spyOn(EventTarget.prototype, 'removeEventListener')
  const { container, unmount } = render(
    <StrictMode>
      <Deck />
    </StrictMode>,
  )
  const root = await ready(container)
  const surface = surfaceOf(root)
  vi.useFakeTimers()
  const request = vi.spyOn(window, 'requestAnimationFrame')
  const cancel = vi.spyOn(window, 'cancelAnimationFrame')
  key(root, 'l')
  pointer(surface, 'pointerDown', 400, 200, 'mouse')
  const frame = request.mock.results.at(-1)?.value
  expect(frame).toBeDefined()
  unmount()
  expect(cancel).toHaveBeenCalledWith(frame)
  expect(
    remove.mock.calls.some(
      ([name], index) =>
        name === 'pointermove' && remove.mock.contexts[index] === surface,
    ),
  ).toBe(true)
  for (const [type, listener] of media.addEventListener.mock.calls)
    expect(media.removeEventListener).toHaveBeenCalledWith(type, listener)
})

test('the panel laser is local to the visible content and restores the previous slide tool', async () => {
  const { container } = render(<Deck />)
  const root = await ready(container)
  const slideSurface = surfaceOf(root)
  key(root, 't')
  key(root, 'h')
  draw(slideSurface)
  fireEvent.click(button(root, 'More information'))
  const panel = within(root).getByRole('dialog')
  const action = within(panel).getByRole('button', { name: 'Panel action' })
  const content = panel.querySelector<HTMLElement>('.ramis-panel-content')!
  Object.defineProperties(content, {
    clientWidth: { value: 800 },
    clientHeight: { value: 400 },
  })
  expect(panel.querySelector('canvas')).toBeNull()
  fireEvent.click(action)
  expect(click).toHaveBeenCalledOnce()
  expect(key(action, 'p')).toBe(true)
  expect(key(action, 'ArrowRight')).toBe(true)
  expect(key(within(panel).getByLabelText('Panel notes'), 'l')).toBe(true)
  expect(panel.querySelector('canvas')).toBeNull()
  expect(key(action, 'L')).toBe(false)
  const canvas = panel.querySelector('canvas')!
  expect(canvas).toHaveAttribute('aria-hidden', 'true')
  expect(content).toHaveAttribute('data-laser')
  expect(slideSurface).toHaveAttribute('data-tool', 'pointer')
  vi.useFakeTimers()
  draw(content, 'touch')
  act(() => vi.advanceTimersByTime(20))
  const { context, strokes } = contexts.get(canvas)!
  expect(context.moveTo).toHaveBeenLastCalledWith(300, 200)
  expect(context.lineTo).toHaveBeenLastCalledWith(700, 200)
  expect(strokes.at(-2)).toEqual({ color: '#ef4444', width: 4.5 })
  expect(strokes.at(-1)?.color).toBe('#ffffff')
  expect(
    contexts.get(slideSurface.querySelectorAll('canvas')[2]),
  ).toBeUndefined()
  fireEvent.click(action, { clientX: 400, clientY: 200, detail: 1 })
  expect(click).toHaveBeenCalledOnce()
  context.clearRect.mockClear()
  fireEvent.scroll(content)
  expect(context.clearRect).toHaveBeenCalled()
  expect(key(content, 'v')).toBe(false)
  expect(panel.querySelector('canvas')).toBeNull()
  fireEvent.click(action)
  expect(click).toHaveBeenCalledTimes(2)
  key(content, 'l')
  expect(panel.querySelector('canvas')).not.toBe(canvas)
  fireEvent.click(within(panel).getByLabelText('Close details'))
  expect(panel).not.toBeInTheDocument()
  expect(button(root, 'Highlighter')).toHaveAttribute('aria-pressed', 'true')
  expect(button(root, 'Clear slide annotations')).toBeEnabled()
  fireEvent.click(button(root, 'Undo annotation'))
  expect(button(root, 'Clear slide annotations')).toBeDisabled()
})

test('panel laser thickness follows the scaled slide even while the panel stays the same size', async () => {
  const { container } = render(<Deck tools={{ laser: { thickness: 12 } }} />)
  const root = await ready(container)
  const slide = root.querySelector<HTMLElement>('.ramis-canvas')!
  const surface = surfaceOf(root)
  const slideLaser = surface.querySelectorAll('canvas')[2]
  vi.useFakeTimers()
  key(root, 'l')
  draw(surface)
  act(() => vi.advanceTimersByTime(20))
  const slideStrokes = contexts.get(slideLaser)!.strokes

  fireEvent.click(button(root, 'More information'))
  const panel = within(root).getByRole('dialog')
  const content = panel.querySelector<HTMLElement>('.ramis-panel-content')!
  Object.defineProperties(content, {
    clientWidth: { value: 800 },
    clientHeight: { value: 280 },
  })
  draw(content)
  act(() => vi.advanceTimersByTime(20))
  const panelLaser = panel.querySelector('canvas')!
  const panelStrokes = contexts.get(panelLaser)!.strokes
  expect(panelStrokes.at(-2)).toEqual(slideStrokes.at(-2))
  expect(panelLaser.style.height).toBe('280px')

  await act(async () => {
    scale = 1.5
    slide.style.transform = 'scale(0.75)'
  })
  act(() => vi.advanceTimersByTime(20))
  expect(panelStrokes.at(-2)?.width).toBeCloseTo(8.1)
  expect(panelLaser.style.height).toBe('280px')

  fireEvent.click(within(panel).getByLabelText('Close details'))
  draw(surface)
  act(() => vi.advanceTimersByTime(20))
  expect(panelStrokes.at(-2)).toEqual(slideStrokes.at(-2))
})

test('a release outside the surface finishes the stroke and toolbar controls work immediately', async () => {
  const { container } = render(<Deck />)
  const root = await ready(container)
  const surface = surfaceOf(root)
  const capture = vi
    .spyOn(surface, 'setPointerCapture')
    .mockImplementation(() => {})
  vi.spyOn(surface, 'hasPointerCapture').mockReturnValue(true)
  const release = vi
    .spyOn(surface, 'releasePointerCapture')
    .mockImplementation(() => {})
  key(root, 't')
  fireEvent.click(button(root, 'Pen'))
  pointer(surface, 'pointerDown', 305, 200, 'mouse')
  pointer(surface, 'pointerMove', 400, 200, 'mouse')
  pointer(document.body, 'pointerUp', 410, 200, 'mouse')
  expect(release).toHaveBeenCalledWith(1)
  expect(button(root, 'Clear slide annotations')).toBeEnabled()
  fireEvent.click(button(root, 'Highlighter'))
  expect(button(root, 'Highlighter')).toHaveAttribute('aria-pressed', 'true')
  expect(capture).toHaveBeenCalledOnce()
  pointer(surface, 'pointerDown', 305, 200, 'mouse')
  fireEvent(
    surface,
    new PointerEvent('lostpointercapture', { bubbles: true, pointerId: 1 }),
  )
  expect(release).toHaveBeenCalledTimes(2)
  fireEvent.click(button(root, 'Undo annotation'))
  expect(button(root, 'Clear slide annotations')).toBeDisabled()
})

test('fullscreen entry and exit release in-flight gestures without discarding history or settings', async () => {
  const { container } = render(<Deck />)
  const root = await ready(container)
  const surface = surfaceOf(root)
  vi.spyOn(surface, 'setPointerCapture').mockImplementation(() => {})
  vi.spyOn(surface, 'hasPointerCapture').mockReturnValue(true)
  const release = vi
    .spyOn(surface, 'releasePointerCapture')
    .mockImplementation(() => {})
  key(root, 't')
  key(root, 'p')
  fireEvent.change(within(root).getByLabelText('Pen custom color'), {
    target: { value: '#2b92f4' },
  })
  draw(surface, 'mouse')
  pointer(surface, 'pointerDown', 330, 200, 'mouse')
  changeFullscreen(root)
  expect(release).toHaveBeenCalledTimes(2)
  key(root, 't')
  expect(button(root, 'Pen')).toHaveAttribute('aria-pressed', 'true')
  pointer(surface, 'pointerDown', 330, 225, 'mouse')
  changeFullscreen(null)
  expect(release).toHaveBeenCalledTimes(3)
  expect(surfaceOf(root)).toBe(surface)
  expect(button(root, 'Pen')).toHaveAttribute('aria-pressed', 'true')
  expect(within(root).getByLabelText('Pen custom color')).toHaveValue('#2b92f4')
  expect(button(root, 'Undo annotation')).toBeEnabled()
  fireEvent.click(button(root, 'Undo annotation'))
  expect(button(root, 'Undo annotation')).toBeDisabled()
  fireEvent.click(button(root, 'Highlighter'))
  expect(button(root, 'Highlighter')).toHaveAttribute('aria-pressed', 'true')
})

test('navigation works after clear, undo, redo, and tool selection while inputs keep their arrow keys', async () => {
  const { container } = render(<Deck />)
  const root = await ready(container)
  const surface = surfaceOf(root)
  key(root, 't')
  key(root, 'p')
  draw(surface)
  function activate(name: string) {
    const control = button(root, name)
    control.focus()
    fireEvent.click(control)
    return control
  }

  for (const [action, disables] of [
    ['Clear slide annotations', true],
    ['Undo annotation', false],
    ['Redo annotation', true],
  ] as const) {
    const control = activate(action)
    if (disables) expect(control).toBeDisabled()
    else expect(control).toBeEnabled()
    expect(disables ? root : control).toHaveFocus()
    expect(key(document.activeElement!, 'ArrowRight')).toBe(false)
    expect(
      button(root, 'Edit slide number, current slide 2'),
    ).toBeInTheDocument()
    expect(key(document.activeElement!, 'ArrowLeft')).toBe(false)
  }
  const pen = activate('Pen')
  expect(pen).toHaveFocus()
  const thickness = within(root).getByLabelText('Pen thickness')
  expect(key(thickness, 'ArrowRight')).toBe(true)
  expect(key(within(root).getByLabelText('Slide notes'), 'ArrowRight')).toBe(
    true,
  )
  expect(button(root, 'Edit slide number, current slide 1')).toBeInTheDocument()
  expect(key(pen, 'ArrowRight')).toBe(false)
  expect(button(root, 'Edit slide number, current slide 2')).toBeInTheDocument()
})
