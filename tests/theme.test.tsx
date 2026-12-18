// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { DetailPanel, InfoTrigger, Presentation, Slide } from '../src'

const storageKey = 'ramis-theme'
const systemQuery = '(prefers-color-scheme: dark)'

function systemTheme(dark: boolean) {
  const media = Object.assign(new EventTarget(), { matches: dark })
  const motion = Object.assign(new EventTarget(), { matches: false })
  const add = vi.spyOn(media, 'addEventListener')
  const remove = vi.spyOn(media, 'removeEventListener')
  vi.stubGlobal('matchMedia', (query: string) =>
    query === systemQuery ? media : motion,
  )
  return {
    add,
    remove,
    change(matches: boolean) {
      act(() => {
        media.matches = matches
        media.dispatchEvent(new Event('change'))
      })
    },
  }
}

async function mount() {
  const view = render(
    <Presentation>
      <Slide title="Intro">
        <InfoTrigger target="details" />
        <DetailPanel id="details" title="Details" />
      </Slide>
      <Slide title="Next" />
    </Presentation>,
  )
  const root = view.container.firstElementChild!
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  return { ...view, root }
}

const trigger = () => screen.getByRole('button', { name: /^Theme:/ })

function select(name: string) {
  fireEvent.click(trigger())
  fireEvent.click(screen.getByRole('menuitemradio', { name }))
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.removeItem(storageKey)
  Reflect.deleteProperty(document, 'fullscreenElement')
})

test('defaults to System and updates on device changes only while System is selected', async () => {
  const device = systemTheme(true)
  const add = vi.spyOn(window, 'addEventListener')
  const remove = vi.spyOn(window, 'removeEventListener')
  const { root, unmount } = await mount()
  expect(trigger()).toHaveAccessibleName('Theme: System')
  expect(root).toHaveAttribute('data-ramis-theme', 'dark')
  expect(localStorage.getItem(storageKey)).toBeNull()
  device.change(false)
  expect(root).toHaveAttribute('data-ramis-theme', 'light')

  const firstListener = device.add.mock.calls[0][1]
  select('Light')
  expect(device.remove).toHaveBeenCalledWith('change', firstListener)
  device.change(true)
  expect(root).toHaveAttribute('data-ramis-theme', 'light')

  select('System')
  expect(root).toHaveAttribute('data-ramis-theme', 'dark')
  expect(localStorage.getItem(storageKey)).toBe('system')
  const lastListener = device.add.mock.calls.at(-1)![1]
  unmount()
  expect(device.remove).toHaveBeenCalledWith('change', lastListener)
  for (const type of ['storage', 'ramis-theme-change']) {
    const subscription = add.mock.calls.find(([name]) => name === type)
    expect(subscription).toBeDefined()
    expect(remove).toHaveBeenCalledWith(type, subscription?.[1])
  }
})

test('the selector supports keyboard navigation and persists a manual choice across mounts', async () => {
  const device = systemTheme(false)
  const { root, unmount } = await mount()
  fireEvent.keyDown(trigger(), { key: 'ArrowDown' })
  const chosen = screen.getByRole('menuitemradio', { name: 'System' })
  expect(chosen).toHaveFocus()
  expect(chosen).toBeChecked()
  fireEvent.keyDown(chosen, { key: 'ArrowUp' })
  const dark = screen.getByRole('menuitemradio', { name: 'Dark' })
  expect(dark).toHaveFocus()
  fireEvent.click(dark)
  expect(trigger()).toHaveFocus()
  expect(trigger()).toHaveAccessibleName('Theme: Dark')
  expect(root).toHaveAttribute('data-ramis-theme', 'dark')
  expect(localStorage.getItem(storageKey)).toBe('dark')
  unmount()

  device.add.mockClear()
  const restored = await mount()
  expect(restored.root).toHaveAttribute('data-ramis-theme', 'dark')
  expect(trigger()).toHaveAccessibleName('Theme: Dark')
  expect(device.add).not.toHaveBeenCalled()
})

test('the selector stays usable when localStorage is unavailable', async () => {
  const device = systemTheme(true)
  vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('Storage is blocked', 'SecurityError')
  })
  const { root } = await mount()
  expect(root).toHaveAttribute('data-ramis-theme', 'dark')
  select('Light')
  expect(root).toHaveAttribute('data-ramis-theme', 'light')
  expect(trigger()).toHaveAccessibleName('Theme: Light')
  select('System')
  expect(root).toHaveAttribute('data-ramis-theme', 'dark')
  device.change(false)
  expect(root).toHaveAttribute('data-ramis-theme', 'light')
})

test('invalid saved values use System and overlay portals stay inside the themed fullscreen root', async () => {
  const device = systemTheme(false)
  localStorage.setItem(storageKey, 'invalid')
  const { root, container } = await mount()
  expect(trigger()).toHaveAccessibleName('Theme: System')
  fireEvent.click(screen.getByRole('button', { name: 'More information' }))
  const dialog = screen.getByRole('dialog', { name: 'Details' })
  expect(dialog.parentElement?.parentElement).toBe(root)
  expect(container).not.toHaveAttribute('data-ramis-theme')
  expect(root.querySelector('.ramis-viewport')).not.toHaveAttribute(
    'data-ramis-theme',
  )

  Object.defineProperty(document, 'fullscreenElement', {
    configurable: true,
    value: root,
  })
  fireEvent(document, new Event('fullscreenchange'))
  expect(root).toHaveAttribute('data-fullscreen')
  device.change(true)
  expect(root).toHaveAttribute('data-ramis-theme', 'dark')
  expect(screen.getByRole('dialog', { name: 'Details' })).toBe(dialog)
  expect(dialog.parentElement?.parentElement).toBe(root)

  fireEvent.click(screen.getByRole('button', { name: 'Close details' }))
  expect(screen.queryByRole('button', { name: /^Theme:/ })).toBeNull()
  fireEvent.keyDown(root, { key: 'n' })
  select('Light')
  expect(root).toHaveAttribute('data-ramis-theme', 'light')
  expect(trigger()).toHaveFocus()
})

test('dismisses the theme menu and removes its outside pointer listeners', async () => {
  const { unmount } = await mount()
  const add = vi.spyOn(document, 'addEventListener')
  const remove = vi.spyOn(document, 'removeEventListener')
  fireEvent.click(trigger())
  fireEvent.keyDown(screen.getByRole('menuitemradio', { checked: true }), {
    key: 'Escape',
  })
  expect(screen.queryByRole('menu', { name: 'Theme' })).toBeNull()
  expect(trigger()).toHaveFocus()
  fireEvent.click(trigger())
  fireEvent.pointerDown(document.body)
  expect(screen.queryByRole('menu', { name: 'Theme' })).toBeNull()
  fireEvent.click(trigger())
  unmount()

  const presses = add.mock.calls.filter(([name]) => name === 'pointerdown')
  expect(presses).toHaveLength(3)
  for (const [, listener] of presses)
    expect(remove).toHaveBeenCalledWith('pointerdown', listener)
})
