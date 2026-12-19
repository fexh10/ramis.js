// @vitest-environment jsdom
import { act, fireEvent, render, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { Deck } from './fixtures'
import {
  button,
  changeFullscreen,
  draw,
  key,
  pointer,
  ready,
  surfaceOf,
} from './helpers'
import { setupPresentationTools } from './setup'

const getCanvasMocks = setupPresentationTools()

test('laser accepts only a primary gesture, draws connected samples, and clears on tool or slide changes', async () => {
  const { contexts } = getCanvasMocks()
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

test('history actions leave temporary laser strokes alone', async () => {
  const { contexts } = getCanvasMocks()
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

test('the panel laser is local to the visible content and restores the previous slide tool', async () => {
  const { contexts } = getCanvasMocks()
  const click = vi.fn()
  const { container } = render(<Deck onAction={click} />)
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
  expect(panel).not.toBeVisible()
  expect(panel.querySelector('canvas')).toBeNull()
  expect(button(root, 'Highlighter')).toHaveAttribute('aria-pressed', 'true')
  expect(button(root, 'Clear slide annotations')).toBeEnabled()
  fireEvent.click(button(root, 'Undo annotation'))
  expect(button(root, 'Clear slide annotations')).toBeDisabled()
})

test('panel laser thickness follows the scaled slide even while the panel stays the same size', async () => {
  const { contexts, setScale } = getCanvasMocks()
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
    setScale(1.5)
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

test.each(['embedded', 'fullscreen'])(
  'drawing tools leave editor pointer events and focus intact in %s mode',
  async (mode) => {
    const { container } = render(<Deck />)
    const root = await ready(container)
    if (mode === 'fullscreen') changeFullscreen(root)
    const surface = surfaceOf(root)
    key(root, 'l')

    function expectNativePointer(editor: HTMLElement, target = editor) {
      editor.focus()
      expect(editor).toHaveFocus()
      expect(
        fireEvent.pointerDown(target, {
          clientX: 400,
          clientY: 200,
          pointerId: 1,
          button: 0,
          buttons: 1,
        }),
      ).toBe(true)
      expect(
        fireEvent.click(target, { clientX: 400, clientY: 200, detail: 1 }),
      ).toBe(true)
      expect(editor).toHaveFocus()
    }

    const notes = within(root).getByLabelText('Slide notes')
    expectNativePointer(notes)
    // A real pointer gesture on ordinary slide content can still draw.
    const copy = within(root).getByText('Slide copy')
    draw(copy)
    expect(root).toHaveFocus()
    expect(surface).toHaveAttribute('data-tool', 'laser')

    fireEvent.click(within(root).getByLabelText('More information'))
    const panel = within(root).getByRole('dialog')
    const content = panel.querySelector<HTMLElement>('.ramis-panel-content')!
    Object.defineProperties(content, {
      clientWidth: { value: 800 },
      clientHeight: { value: 400 },
    })
    expect(content).toHaveAttribute('data-laser')
    const panelNotes =
      within(panel).getByLabelText<HTMLInputElement>('Panel notes')
    expectNativePointer(panelNotes)
    expectNativePointer(panelNotes, panelNotes.labels![0])
    expectNativePointer(within(panel).getByLabelText('Panel textarea'))
    const editable = within(panel).getByLabelText('Panel editor')
    expectNativePointer(editable, editable.firstElementChild as HTMLElement)
    draw(content)
    expect(content).toHaveFocus()
    key(content, 'Escape')
    expect(within(root).getByLabelText('More information')).toHaveFocus()
  },
)
