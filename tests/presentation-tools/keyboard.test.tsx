// @vitest-environment jsdom
import { fireEvent, render, waitFor, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { Deck } from './fixtures'
import { button, draw, key, ready, surfaceOf } from './helpers'
import { setupPresentationTools } from './setup'

setupPresentationTools()

test('pointer defaults to pass-through, tool shortcuts are scoped and inputs retain native shortcuts', async () => {
  const click = vi.fn()
  const { container } = render(
    <>
      <Deck onAction={click} />
      <Deck onAction={click} />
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
