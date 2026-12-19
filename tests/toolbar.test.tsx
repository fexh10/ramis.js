// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Fragment, Presentation, Slide } from '../src'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function deck(showToolbar?: boolean) {
  return (
    <Presentation showToolbar={showToolbar}>
      <Slide title="Intro" />
      <Slide />
      <Slide title="Summary" />
    </Presentation>
  )
}

const button = (name: string) => screen.getByRole('button', { name })

async function mount() {
  const view = render(deck())
  await waitFor(() => expect(button('Next step')).toBeEnabled())
  return {
    ...view,
    root: view.container.querySelector<HTMLElement>('.ramis-root')!,
    trigger: button('Go to slide'),
  }
}

test('default controls follow engine readiness, boundaries and shortcuts', async () => {
  const { container } = render(deck())
  const previous = button('Previous step')
  const next = button('Next step')
  expect(previous).toHaveAttribute('data-ramis-tooltip', 'Previous step (←)')
  expect(next).toHaveAttribute('data-ramis-tooltip', 'Next step (→)')
  expect(next).toBeDisabled()
  expect(button('Go to slide')).toBeDisabled()
  await waitFor(() => expect(next).toBeEnabled())
  expect(previous).toBeDisabled()
  expect(button('Edit slide number, current slide 1')).toHaveTextContent('1')
  fireEvent.click(next)
  expect(button('Edit slide number, current slide 2')).toHaveTextContent('2')
  fireEvent.click(previous)
  expect(previous).toBeDisabled()
  fireEvent.keyDown(container.firstElementChild!, { key: 'End' })
  expect(button('Edit slide number, current slide 3')).toHaveTextContent('3')
  expect(next).toBeDisabled()
})

test('step buttons reveal and hide fragments before changing slides', async () => {
  render(
    <Presentation>
      <Slide>
        <Fragment>Reveal me</Fragment>
      </Slide>
      <Slide title="Second" />
    </Presentation>,
  )
  const fragment = screen.getByText('Reveal me')
  const next = button('Next step')
  const previous = button('Previous step')
  await waitFor(() => expect(next).toBeEnabled())

  fireEvent.click(next)
  expect(fragment).toHaveClass('visible')
  expect(button('Edit slide number, current slide 1')).toBeEnabled()
  fireEvent.click(previous)
  expect(fragment).not.toHaveClass('visible')
  fireEvent.click(next)
  fireEvent.click(next)
  expect(button('Edit slide number, current slide 2')).toBeEnabled()
})

test('removing the toolbar leaves only the viewport and keeps navigation live', async () => {
  const { root, rerender } = await mount()
  expect(root.querySelector('.ramis-viewport')?.nextElementSibling).toBe(
    screen.getByRole('group'),
  )
  rerender(deck(false))
  expect(root.children).toHaveLength(1)
  expect(screen.queryByRole('group')).toBeNull()
  fireEvent.keyDown(root, { key: 'PageDown' })
  rerender(deck(true))
  expect(button('Edit slide number, current slide 2')).toHaveTextContent('2')
})

test('menu moves focus independently, selects untitled slides and restores focus', async () => {
  const { trigger } = await mount()
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  const [first, second, last] = screen.getAllByRole('menuitemradio')
  expect(first).toHaveFocus()
  expect(first).toBeChecked()
  fireEvent.keyDown(first, { key: 'End' })
  expect(last).toHaveFocus()
  fireEvent.keyDown(last, { key: 'ArrowLeft' })
  expect(second).toHaveFocus()
  expect(second).toHaveTextContent('Slide 2')
  expect(button('Edit slide number, current slide 1')).toHaveTextContent('1')
  fireEvent.click(second)
  expect(screen.queryByRole('menu')).toBeNull()
  expect(trigger).toHaveFocus()
  expect(button('Edit slide number, current slide 2')).toHaveTextContent('2')
  fireEvent.click(trigger)
  const selected = screen.getByRole('menuitemradio', { checked: true })
  expect(selected).toHaveFocus()
  expect(fireEvent.keyDown(selected, { key: 'Escape' })).toBe(true)
  expect(trigger).toHaveFocus()
  expect(trigger).toHaveAttribute('aria-expanded', 'false')
})

test('outside presses dismiss the menu and listeners are removed on close and unmount', async () => {
  const { trigger, unmount } = await mount()
  const add = vi.spyOn(document, 'addEventListener')
  const remove = vi.spyOn(document, 'removeEventListener')
  fireEvent.click(trigger)
  fireEvent.pointerDown(document.body)
  expect(screen.queryByRole('menu')).toBeNull()
  fireEvent.click(trigger)
  unmount()
  const presses = add.mock.calls.filter(([name]) => name === 'pointerdown')
  expect(presses).toHaveLength(2)
  for (const [, listener] of presses)
    expect(remove).toHaveBeenCalledWith('pointerdown', listener)
})

test('opening a panel closes the other panels and updates all navigation buttons', async () => {
  const { root, trigger: slides } = await mount()
  const theme = screen.getByRole('button', { name: /^Theme:/ })
  const tools = button('Toggle presentation tools')
  const panelFor = (trigger: HTMLElement) => {
    if (trigger === slides)
      return screen.queryByRole('menu', { name: 'Slides' })
    if (trigger === theme) return screen.queryByRole('menu', { name: 'Theme' })
    return screen.queryByRole('group', { name: 'Presentation tools' })
  }

  // Each panel replaces both of the others, even without an outside press.
  for (const opened of [slides, tools, theme, slides, theme, tools, slides]) {
    fireEvent.click(opened)
    for (const trigger of [slides, theme, tools]) {
      expect(trigger).toHaveAttribute(
        'aria-expanded',
        String(trigger === opened),
      )
      if (trigger === opened)
        expect(panelFor(trigger)).toHaveAttribute(
          'id',
          trigger.getAttribute('aria-controls'),
        )
      else {
        expect(trigger).not.toHaveAttribute('aria-controls')
        expect(panelFor(trigger)).toBeNull()
      }
    }
  }

  const exiting = root.querySelector('.ramis-tools-panel')!
  expect(exiting).toHaveAttribute('data-exiting')
  expect(exiting).toHaveAttribute('inert')
  fireEvent(exiting, new Event('webkitAnimationEnd', { bubbles: true }))
  expect(exiting).not.toHaveAttribute('data-exiting')
  expect(panelFor(slides)).toBeVisible()
})

test('menu keys and the T shortcut switch panels while preserving focus and tool settings', async () => {
  const { root, trigger: slides } = await mount()
  const theme = screen.getByRole('button', { name: /^Theme:/ })
  const tools = button('Toggle presentation tools')

  fireEvent.keyDown(root, { key: 't' })
  fireEvent.click(button('Pen'))
  fireEvent.change(screen.getByRole('slider', { name: 'Pen thickness' }), {
    target: { value: '8' },
  })
  fireEvent.keyDown(slides, { key: 'ArrowDown' })
  expect(tools).toHaveAttribute('aria-expanded', 'false')
  const currentSlide = screen.getByRole('menuitemradio', { checked: true })
  expect(currentSlide).toHaveFocus()
  fireEvent.keyDown(currentSlide, { key: 'T' })
  expect(slides).toHaveAttribute('aria-expanded', 'false')
  expect(button('Pen')).toHaveFocus()
  expect(button('Pen')).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('slider', { name: 'Pen thickness' })).toHaveValue('8')

  fireEvent.keyDown(theme, { key: 'ArrowUp' })
  expect(tools).toHaveAttribute('aria-expanded', 'false')
  const currentTheme = screen.getByRole('menuitemradio', { checked: true })
  expect(currentTheme).toHaveFocus()
  fireEvent.keyDown(currentTheme, { key: 't' })
  expect(theme).toHaveAttribute('aria-expanded', 'false')
  expect(button('Pen')).toHaveFocus()
  fireEvent.keyDown(button('Pen'), { key: 't' })
  expect(tools).toHaveAttribute('aria-expanded', 'false')
  expect(tools).toHaveFocus()
})

test('fullscreen removes controls, closes menus and preserves the slide tree and shortcuts', async () => {
  const { root, trigger, rerender } = await mount()
  const viewport = root.firstElementChild
  fireEvent.click(button('Next step'))
  const enter = vi.fn()
  const exit = vi.fn()
  Object.assign(root, { requestFullscreen: enter })
  Object.defineProperty(document, 'exitFullscreen', {
    configurable: true,
    value: exit,
  })
  function change(element: Element | null) {
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      value: element,
    })
    fireEvent(document, new Event('fullscreenchange'))
  }
  try {
    const toggle = button('Enter fullscreen')
    fireEvent.click(toggle)
    expect(enter).toHaveBeenCalledOnce()
    expect(toggle).toBeInTheDocument()
    fireEvent.click(trigger)
    change(root)
    expect(screen.queryByRole('group')).toBeNull()
    expect(root.firstElementChild).toBe(viewport)
    expect(root).toHaveFocus()
    fireEvent.keyDown(root, { key: 'F' })
    expect(exit).toHaveBeenCalledOnce()
    change(null)
    expect(screen.queryByRole('menu')).toBeNull()
    fireEvent.click(button('Edit slide number, current slide 2'))
    change(root)
    expect(screen.queryByRole('textbox')).toBeNull()
    change(null)
    expect(button('Edit slide number, current slide 2')).toBeEnabled()
    rerender(deck(false))
    change(root)
    change(null)
    expect(screen.queryByRole('group')).toBeNull()
  } finally {
    Reflect.deleteProperty(document, 'fullscreenElement')
    Reflect.deleteProperty(document, 'exitFullscreen')
  }
})

function editNumber() {
  fireEvent.click(button('Edit slide number, current slide 1'))
  return screen.getByRole<HTMLInputElement>('textbox', { name: 'Slide number' })
}

test('counter selects the current number and commits one-based input', async () => {
  await mount()
  const input = editNumber()
  expect(input).toHaveFocus()
  expect(input).toHaveValue('1')
  expect([input.selectionStart, input.selectionEnd]).toEqual([0, 1])
  expect(screen.getByText('/')).toBeVisible()
  expect(screen.getByText('3')).toBeVisible()
  fireEvent.change(input, { target: { value: '3' } })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(button('Edit slide number, current slide 3')).toHaveFocus()
  expect(button('Next step')).toBeDisabled()
})

test('invalid input keeps the editor open without changing slides', async () => {
  await mount()
  const input = editNumber()
  for (const value of ['', '0', '-1', '4', '1.5', '2x', '2e0', ' ']) {
    fireEvent.change(input, { target: { value } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(input).toHaveFocus()
    expect(input).toBeInvalid()
    expect(input).toHaveAccessibleDescription(
      'Enter a whole number from 1 to 3.',
    )
    expect(button('Previous step')).toBeDisabled()
  }
  fireEvent.change(input, { target: { value: '2' } })
  expect(input).toBeValid()
  fireEvent.keyDown(input, { key: 'Escape' })
  expect(button('Edit slide number, current slide 1')).toHaveFocus()
})

test('editing leaves shortcuts to the input and presentation shortcuts resume after blur', async () => {
  const { root } = await mount()
  const enter = vi.fn()
  Object.assign(root, { requestFullscreen: enter })
  const input = editNumber()
  fireEvent.change(input, { target: { value: '3' } })
  for (const key of ['ArrowRight', 'PageDown', 'End', 'Home', 'F'])
    expect(fireEvent.keyDown(input, { key })).toBe(true)
  expect(enter).not.toHaveBeenCalled()
  fireEvent.blur(input)
  expect(screen.queryByRole('textbox')).toBeNull()
  editNumber()
  root.focus()
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(button('Edit slide number, current slide 2')).toBeEnabled()
})
