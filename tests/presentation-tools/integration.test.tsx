// @vitest-environment jsdom
import { act, fireEvent, render, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { Fragment, Presentation, Slide } from '../../src'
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
