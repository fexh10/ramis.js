// @vitest-environment jsdom
import { fireEvent, render, waitFor, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { Deck } from './fixtures'
import {
  button,
  changeFullscreen,
  draw,
  key,
  ready,
  surfaceOf,
} from './helpers'
import { setupPresentationTools } from './setup'

setupPresentationTools()

test('remaps, disables and resolves collisions per deck in a fixed order', async () => {
  const { container, rerender } = render(
    <>
      <Deck
        keyboardShortcuts={{
          next: ['J', 'Home', 'Control+K'],
          previous: 'j',
          toggleFullscreen: [
            'Tab',
            'Shift+Escape',
            'F11',
            'Ctrl+Ctrl+Q',
            'abc',
          ],
          first: undefined,
          last: false,
        }}
      />
      <Deck />
    </>,
  )
  const root = await ready(container)
  const other = container.children[1] as HTMLElement
  await waitFor(() => expect(other).toHaveAttribute('aria-busy', 'false'))
  root.requestFullscreen = vi.fn()
  for (const value of [
    'j',
    'ArrowRight',
    'PageDown',
    'End',
    'Tab',
    'F11',
    'abc',
    'f',
  ])
    expect(key(root, value)).toBe(true)
  expect(key(root, 'Escape', { shiftKey: true })).toBe(true)
  expect(key(root, 'q', { ctrlKey: true })).toBe(true)
  expect(root.requestFullscreen).not.toHaveBeenCalled()
  expect(key(root, 'k', { ctrlKey: true, shiftKey: true })).toBe(true)
  expect(key(root, 'K', { ctrlKey: true })).toBe(false)
  expect(button(root, 'Edit slide number, current slide 2')).toBeInTheDocument()
  expect(
    button(other, 'Edit slide number, current slide 1'),
  ).toBeInTheDocument()
  expect(key(root, 'Home')).toBe(false)
  expect(key(root, 'k', { ctrlKey: true })).toBe(false)
  expect(key(root, 'J')).toBe(false)
  expect(key(other, 'ArrowRight', { shiftKey: true })).toBe(false)
  expect(button(root, 'Next slide')).toHaveAttribute(
    'data-ramis-tooltip',
    'Next slide (Control+K)',
  )

  rerender(
    <>
      <Deck keyboardShortcuts={{ next: 'M' }} />
      <Deck />
    </>,
  )
  expect(key(root, 'k', { ctrlKey: true })).toBe(true)
  expect(key(root, 'm')).toBe(false)
})

test('remapped tools and history respect editable content, active tools and overlays', async () => {
  const { container } = render(
    <Deck
      keyboardShortcuts={{
        toggleTools: 'U',
        pen: 'B',
        laser: 'G',
        undoAnnotation: 'Ctrl+Y',
        redoAnnotation: 'Meta+Y',
      }}
    />,
  )
  const root = await ready(container)
  const surface = surfaceOf(root)
  const notes = within(root).getByLabelText('Slide notes')
  expect(key(notes, 'b')).toBe(true)
  expect(key(notes, 'y', { ctrlKey: true })).toBe(true)
  expect(key(root, 't')).toBe(true)
  expect(key(root, 'u', { repeat: true })).toBe(true)
  expect(key(root, 'u')).toBe(false)
  expect(button(root, 'Pointer')).toHaveFocus()
  expect(key(root, 'p')).toBe(true)
  expect(key(button(root, 'Interactive content'), 'b')).toBe(true)
  expect(key(root, 'b', { isComposing: true })).toBe(true)
  expect(key(root, 'b')).toBe(false)
  draw(surface)
  expect(key(root, 'z', { ctrlKey: true })).toBe(true)
  expect(key(root, 'y', { ctrlKey: true })).toBe(false)
  expect(key(root, 'y', { ctrlKey: true })).toBe(true)
  expect(key(root, 'y', { metaKey: true })).toBe(false)
  expect(button(root, 'Pen')).toHaveAttribute('data-ramis-tooltip', 'Pen (B)')
  key(root, 'v')
  fireEvent.click(button(root, 'More information'))
  const action = button(root, 'Panel action')
  expect(key(root, 'b')).toBe(true)
  expect(key(action, 'ArrowRight')).toBe(true)
  expect(key(action, 'b')).toBe(true)
  expect(key(action, 'l')).toBe(true)
  expect(key(action, 'g')).toBe(false)
  expect(
    within(root).getByRole('dialog').querySelector('[data-laser]'),
  ).toBeInTheDocument()
  expect(key(action, 'Escape')).toBe(true)
  expect(button(root, 'More information')).toHaveFocus()
  expect(surface).toHaveAttribute('data-tool', 'pointer')
})

test('fullscreen remaps and global disabling leave native keys and controls available', async () => {
  const options = { toggleFullscreen: 'G', toggleNavigation: 'M' }
  const { container, rerender } = render(<Deck keyboardShortcuts={options} />)
  const root = await ready(container)
  root.requestFullscreen = vi.fn(async () => changeFullscreen(root))
  expect(key(root, 'm')).toBe(true)
  expect(key(root, 'f')).toBe(true)
  expect(key(root, 'g', { repeat: true })).toBe(true)
  expect(key(root, 'g')).toBe(false)
  expect(root.requestFullscreen).toHaveBeenCalledOnce()
  expect(key(root, 'n')).toBe(true)
  expect(key(root, 'm')).toBe(false)
  expect(button(root, 'Exit fullscreen')).toBeVisible()

  rerender(<Deck keyboardShortcuts={false} />)
  for (const value of [
    'ArrowRight',
    'End',
    'F',
    'G',
    'M',
    'T',
    'P',
    'Tab',
    'Escape',
    'F11',
  ])
    expect(key(root, value)).toBe(true)
  expect(root).toHaveAttribute('data-fullscreen', 'true')
  expect(button(root, 'Exit fullscreen')).toHaveAttribute(
    'data-ramis-tooltip',
    'Exit fullscreen',
  )
  changeFullscreen(null)
  fireEvent.click(button(root, 'Toggle presentation tools'))
  fireEvent.click(button(root, 'Pen'))
  expect(surfaceOf(root)).toHaveAttribute('data-tool', 'pen')
  fireEvent.click(button(root, 'Pointer'))
  fireEvent.click(button(root, 'More information'))
  expect(key(button(root, 'Close details'), 'Tab', { shiftKey: true })).toBe(
    false,
  )
  expect(button(root, 'Panel action')).toHaveFocus()
  expect(key(button(root, 'Panel action'), 'Escape')).toBe(true)
  expect(button(root, 'More information')).toHaveFocus()
  fireEvent.click(button(root, 'Next slide'))
  expect(button(root, 'Edit slide number, current slide 2')).toBeInTheDocument()
})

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

test.each(['embedded', 'fullscreen'])(
  'keeps native editing keys and custom shortcuts out of presentation handling in %s mode',
  async (mode) => {
    const { container } = render(
      <Deck
        keyboardShortcuts={{
          next: ['ArrowRight', 'Backspace', 'Delete', 'Ctrl+A', 'Meta+V'],
          laser: ['L', 'Ctrl+X', 'Meta+C'],
          toggleFullscreen: 'F',
        }}
      />,
    )
    const root = await ready(container)
    root.requestFullscreen = vi.fn()
    const exitFullscreen = vi.fn()
    const restoreExitFullscreen = Object.getOwnPropertyDescriptor(
      document,
      'exitFullscreen',
    )
    Object.defineProperty(document, 'exitFullscreen', {
      configurable: true,
      value: exitFullscreen,
    })
    try {
      if (mode === 'fullscreen') changeFullscreen(root)
      const surface = surfaceOf(root)
      key(root, 'p')
      draw(surface)
      const notes = within(root).getByLabelText('Slide notes')
      const editorHost = document.createElement('div')
      notes.after(editorHost)
      const shadow = editorHost.attachShadow({ mode: 'open' })
      const shadowInput = document.createElement('input')
      shadow.append(shadowInput)
      shadowInput.focus()
      expect(root.ownerDocument.activeElement).toBe(editorHost)
      expect(key(shadowInput, 'ArrowRight', { composed: true })).toBe(true)
      expect(surface).toHaveAttribute('data-tool', 'pen')
      const nativeKeys: Array<[string, KeyboardEventInit?]> = [
        ['l'],
        ['f'],
        ['ArrowLeft'],
        ['ArrowRight', { shiftKey: true }],
        ['Home'],
        ['End'],
        ['Backspace'],
        ['Delete'],
        ['a', { ctrlKey: true }],
        ['c', { metaKey: true }],
        ['v', { metaKey: true }],
        ['x', { ctrlKey: true }],
        ['z', { ctrlKey: true }],
        ['z', { metaKey: true, shiftKey: true }],
      ]

      function expectNativeKeys(editor: HTMLElement) {
        editor.focus()
        expect(editor).toHaveFocus()
        for (const [letter, modifiers] of nativeKeys)
          expect(key(editor, letter, modifiers)).toBe(true)
        // A retargeted key still must not start a shortcut while focus is
        // inside an editor belonging to this presentation.
        expect(key(root, 'f')).toBe(true)
        expect(editor).toHaveFocus()
      }

      expectNativeKeys(notes)
      expectNativeKeys(within(root).getByLabelText('Slide textarea'))
      expectNativeKeys(within(root).getByLabelText('Slide editor'))
      expect(surface).toHaveAttribute('data-tool', 'pen')
      const trigger = within(root).getByLabelText('More information')
      fireEvent.click(trigger)
      const panel = within(root).getByRole('dialog')
      expectNativeKeys(within(panel).getByLabelText('Panel notes'))
      expectNativeKeys(within(panel).getByLabelText('Panel textarea'))
      const editable = within(panel).getByLabelText('Panel editor')
      expectNativeKeys(editable)
      expect(key(editable.firstElementChild!, 'l')).toBe(true)
      expect(panel.querySelector('[data-laser]')).toBeNull()
      expect(root.requestFullscreen).not.toHaveBeenCalled()
      expect(exitFullscreen).not.toHaveBeenCalled()

      const action = within(panel).getByText('Panel action')
      action.focus()
      expect(key(action, 'x', { ctrlKey: true })).toBe(false)
      expect(panel.querySelector('[data-laser]')).toBeInTheDocument()
      key(action, 'Escape')
      expect(trigger).toHaveFocus()
      expect(surface).toHaveAttribute('data-tool', 'pen')
      expect(key(trigger, 'Delete')).toBe(false)
      expect(root.querySelector('#two')).toHaveClass('present')
    } finally {
      if (restoreExitFullscreen)
        Object.defineProperty(document, 'exitFullscreen', restoreExitFullscreen)
      else Reflect.deleteProperty(document, 'exitFullscreen')
    }
  },
)
