// @vitest-environment jsdom
import { fireEvent, render, waitFor, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { StrictMode } from 'react'
import { Presentation, Slide } from '../../src'
import { Deck } from './fixtures'
import {
  button,
  canvasOf,
  changeFullscreen,
  draw,
  key,
  pointer,
  ready,
  surfaceOf,
} from './helpers'
import { setupPresentationTools } from './setup'

const getCanvasMocks = setupPresentationTools()

test('keeps annotations with a keyed slide without an id when its position changes', async () => {
  function ReorderableDeck({ order }: { order: string[] }) {
    return (
      <Presentation>
        {order.map((title) => (
          <Slide key={title} title={title} />
        ))}
      </Presentation>
    )
  }
  const { container, rerender } = render(
    <ReorderableDeck order={['A', 'B', 'C']} />,
  )
  const root = await ready(container)
  key(root, 'ArrowRight')
  key(root, 't')
  key(root, 'p')
  draw(surfaceOf(root))
  const undo = button(root, 'Undo annotation')
  expect(undo).toBeEnabled()

  rerender(<ReorderableDeck order={['B', 'C', 'A']} />)
  await waitFor(() =>
    expect(
      button(root, 'Edit slide number, current slide 1'),
    ).toBeInTheDocument(),
  )
  expect(root.querySelector('section.present')).toHaveAttribute(
    'aria-label',
    'B',
  )
  expect(undo).toBeEnabled()
  key(root, 'ArrowRight')
  expect(undo).toBeDisabled()
  key(root, 'ArrowLeft')
  expect(undo).toBeEnabled()
})

test('pen, highlighter, grouped erasing, undo, redo and clear work per slide', async () => {
  const { contexts } = getCanvasMocks()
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

  fireEvent.click(button(root, 'Next step'))
  expect(undo).toBeDisabled()
  expect(clear).toBeDisabled()
  key(root, 'p')
  draw(surface, 'mouse')
  expect(undo).toBeEnabled()
  fireEvent.click(button(root, 'Previous step'))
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
  fireEvent.click(button(root, 'Next step'))
  expect(clear).toBeEnabled()
  expect(redo).toBeDisabled()
})

test('coalesced input, pointer capture and cancellation do not leave partial operations', async () => {
  const { contexts } = getCanvasMocks()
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
  const { contexts, setScale } = getCanvasMocks()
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
  setScale(0.5)
  fireEvent(window, new Event('resize'))
  expect(canvas.width).toBe(800)
  expect(context.setTransform).toHaveBeenLastCalledWith(2, 0, 0, 2, 0, 0)
  expect(context.moveTo).toHaveBeenLastCalledWith(100, 75)
  setScale(1.5)
  changeFullscreen(root)
  expect(canvas.width).toBe(2400)
  expect(canvasOf(root)).toBe(canvas)
  expect(context.moveTo).toHaveBeenLastCalledWith(300, 225)
  expect(button(root, 'Interactive content')).toBe(slide)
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
  const viewport = surface.parentElement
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
        name === 'pointermove' && remove.mock.contexts[index] === viewport,
    ),
  ).toBe(true)
  for (const [type, listener] of media.addEventListener.mock.calls)
    expect(media.removeEventListener).toHaveBeenCalledWith(type, listener)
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

test('keeps annotations on a reconciled Markdown slide through edits and reordering', async () => {
  const { Markdown, MarkdownSlides } = await import('../../src/plugins')
  const join = (...slides: string[]) => slides.join('\n\n---\n\n')
  const a = '<!-- slide-id: alpha -->\n# Alpha'
  const b = '<!-- slide-id: beta -->\n# Beta'
  const c = '<!-- slide-id: gamma -->\n# Gamma'
  function Deck({ source }: { source: string }) {
    return (
      <Presentation plugins={[Markdown]} initialSlide={1}>
        <MarkdownSlides source={source} />
      </Presentation>
    )
  }
  const { container, rerender } = render(<Deck source={join(a, b, c)} />)
  const root = await ready(container)
  await waitFor(() =>
    expect(root.querySelector('section.present h1')).toHaveTextContent('Beta'),
  )
  const active = root.querySelector('section.present')
  key(root, 't')
  key(root, 'p')
  draw(surfaceOf(root))
  const undo = button(root, 'Undo annotation')
  expect(undo).toBeEnabled()
  rerender(
    <Deck
      source={join(c, a, '<!-- slide-id: beta -->\n# New content for beta')}
    />,
  )
  await waitFor(() =>
    expect(root.querySelector('section.present h1')).toHaveTextContent(
      'New content for beta',
    ),
  )
  expect(root.querySelector('section.present')).toBe(active)
  expect(undo).toBeEnabled()
  key(root, 'ArrowLeft')
  expect(undo).toBeDisabled()
  key(root, 'ArrowRight')
  expect(undo).toBeEnabled()
  rerender(<Deck source={join(c, a)} />)
  await waitFor(() => expect(active).not.toBeInTheDocument())
  expect(undo).toBeDisabled()
})
