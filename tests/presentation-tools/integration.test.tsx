// @vitest-environment jsdom
import { act, fireEvent, render, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import { Fragment, Presentation, Slide, usePresentation } from '../../src'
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

setupPresentationTools()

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
  fireEvent.click(button(root, 'Next step'))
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

test('fullscreen suppresses touch scrolling only where an active tool can draw', async () => {
  const { container } = render(<Deck />)
  const root = await ready(container)
  const slideText = within(root).getByText('Slide copy')
  const notes = within(root).getByRole('textbox', { name: 'Slide notes' })
  const touch = (element: HTMLElement, clientX = 300) =>
    fireEvent.touchStart(element, {
      changedTouches: [{ clientX, clientY: 200 }],
    })

  key(root, 'p')
  expect(surfaceOf(root)).not.toHaveAttribute('data-ramis-touch-handler')
  expect(touch(slideText)).toBe(true)
  changeFullscreen(root)
  expect(surfaceOf(root)).toHaveAttribute('data-ramis-touch-handler')
  expect(touch(slideText)).toBe(false)
  expect(touch(notes)).toBe(true)
  expect(touch(slideText, -10)).toBe(true)

  expect(
    fireEvent.pointerDown(slideText, {
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
      buttons: 1,
      clientX: 300,
      clientY: 200,
    }),
  ).toBe(false)
  pointer(slideText, 'pointerCancel', 300, 200, 'mouse')

  pointer(slideText, 'pointerDown', 300, 200, 'touch')
  pointer(slideText, 'pointerMove', 500, 200, 'touch')
  pointer(slideText, 'pointerUp', 700, 200, 'touch')
  key(root, 't')
  expect(button(root, 'Undo annotation')).toBeEnabled()
  key(root, 'v')
  expect(touch(slideText)).toBe(true)
  key(root, 'h')
  expect(touch(slideText)).toBe(false)
  changeFullscreen(null)
  expect(touch(slideText)).toBe(true)
})

test('Gecko uses the touch handler in embedded presentations', async () => {
  vi.stubGlobal('CSS', {
    supports: (property: string, value: string) =>
      property === '-moz-appearance' && value === 'none',
  })
  try {
    const { container } = render(<Deck />)
    const root = await ready(container)
    const text = within(root).getByText('Slide copy')
    const touch = () =>
      fireEvent.touchStart(text, {
        changedTouches: [{ clientX: 300, clientY: 200 }],
      })

    expect(touch()).toBe(true)
    expect(surfaceOf(root)).toHaveAttribute('data-ramis-touch-handler')
    key(root, 'p')
    expect(touch()).toBe(false)
    changeFullscreen(root)
    changeFullscreen(null)
    expect(touch()).toBe(false)
    key(root, 'v')
    expect(touch()).toBe(true)
  } finally {
    vi.unstubAllGlobals()
  }
})

function CustomControls() {
  const state = usePresentation()
  const [count, setCount] = useState(0)
  return (
    <div aria-label="Custom controls">
      <button onClick={() => setCount(count + 1)}>Count {count}</button>
      <button onClick={state.next}>Advance</button>
      <button onClick={state.previous}>Rewind</button>
      <button onClick={() => state.goTo(1)}>Jump</button>
      <button onClick={() => state.goTo(0)}>Return</button>
      <button
        disabled={!state.toolsAvailable}
        onClick={() => state.selectTool('pen')}
      >
        Select pen
      </button>
      <button disabled={!state.canUndo} onClick={state.undoAnnotation}>
        Custom undo
      </button>
      <button disabled={!state.canRedo} onClick={state.redoAnnotation}>
        Custom redo
      </button>
      <button disabled={!state.canClear} onClick={state.clearAnnotations}>
        Custom clear
      </button>
      <output aria-label="Deck state">
        {state.currentIndex}:{state.fragmentStep}/{state.totalFragmentSteps}{' '}
        {state.activeTool}
        {state.isFullscreen ? ' fullscreen' : ''}
      </output>
    </div>
  )
}

test('keeps custom controls mounted and reports grouped fragment progress across navigation and edits', async () => {
  function Example() {
    const [extra, setExtra] = useState(false)
    return (
      <Presentation controls={<CustomControls />}>
        <Slide>
          <button onClick={() => setExtra(!extra)}>Toggle fragment</button>
          <Fragment index={4}>First</Fragment>
          <Fragment index={4}>Also first</Fragment>
          {extra && <Fragment>Second</Fragment>}
        </Slide>
        <Slide>
          <Fragment>Other slide step</Fragment>
        </Slide>
      </Presentation>
    )
  }
  const { container } = render(<Example />)
  const root = await ready(container)
  const output = within(root).getByLabelText('Deck state')
  const count = button(root, 'Count 0')
  expect(count.closest('.ramis-canvas')).toBeNull()
  expect(button(root, 'Next step')).toBeInTheDocument()
  fireEvent.click(count)
  expect(output).toHaveTextContent('0:0/1')
  fireEvent.click(button(root, 'Advance'))
  expect(output).toHaveTextContent('0:1/1')
  fireEvent.click(button(root, 'Toggle fragment'))
  await waitFor(() => expect(output).toHaveTextContent('0:1/2'))
  fireEvent.click(button(root, 'Advance'))
  expect(output).toHaveTextContent('0:2/2')
  fireEvent.click(button(root, 'Toggle fragment'))
  await waitFor(() => expect(output).toHaveTextContent('0:1/1'))
  fireEvent.click(button(root, 'Rewind'))
  expect(output).toHaveTextContent('0:0/1')
  fireEvent.click(button(root, 'Jump'))
  expect(output).toHaveTextContent('1:0/1')
  changeFullscreen(root)
  expect(output).toHaveTextContent('fullscreen')
  fireEvent.click(button(root, 'Return'))
  expect(output).toHaveTextContent('0:1/1')
  fireEvent.click(button(root, 'Rewind'))
  expect(output).toHaveTextContent('0:0/1')
  changeFullscreen(null)
  expect(button(root, 'Count 1')).toBe(count)
})

test('custom tool commands work without the toolbar, are slide-scoped and honor disabled tools', async () => {
  function Example({ enabled = true }) {
    return (
      <Presentation
        showToolbar={false}
        tools={{ enabled }}
        controls={<CustomControls />}
      >
        <Slide>First</Slide>
        <Slide>Second</Slide>
      </Presentation>
    )
  }
  const view = render(<Example />)
  const root = await ready(view.container)
  const other = render(<Example />)
  const otherRoot = await ready(other.container)
  const undo = button(root, 'Custom undo')
  const redo = button(root, 'Custom redo')
  const clear = button(root, 'Custom clear')
  expect(undo).toBeDisabled()
  fireEvent.click(button(root, 'Select pen'))
  expect(surfaceOf(root)).toHaveAttribute('data-tool', 'pen')
  expect(surfaceOf(otherRoot)).toHaveAttribute('data-tool', 'pointer')
  draw(surfaceOf(root))
  expect(undo).toBeEnabled()
  expect(button(otherRoot, 'Custom undo')).toBeDisabled()
  fireEvent.click(button(root, 'Jump'))
  expect(undo).toBeDisabled()
  fireEvent.click(button(root, 'Return'))
  fireEvent.click(undo)
  expect(redo).toBeEnabled()
  expect(clear).toBeDisabled()
  fireEvent.click(redo)
  expect(clear).toBeEnabled()
  fireEvent.click(clear)
  expect(clear).toBeDisabled()
  fireEvent.click(undo)
  expect(clear).toBeEnabled()
  view.rerender(<Example enabled={false} />)
  expect(button(root, 'Select pen')).toBeDisabled()
  expect(undo).toBeDisabled()
  expect(redo).toBeDisabled()
  expect(clear).toBeDisabled()
})
