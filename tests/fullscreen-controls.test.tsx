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
import { afterEach, expect, test, vi } from 'vitest'
import { DetailPanel, InfoTrigger, Presentation, Slide } from '../src'

function Deck({
  showToolbar,
  enabled,
}: {
  showToolbar?: boolean
  enabled?: boolean
}) {
  return (
    <Presentation showToolbar={showToolbar} tools={{ enabled }}>
      <Slide title="Intro">
        <InfoTrigger target="example" />
        <DetailPanel id="example" title="Example">
          <button type="button">Panel action</button>
        </DetailPanel>
      </Slide>
      <Slide title="Next" />
    </Presentation>
  )
}

async function setup(props: Parameters<typeof Deck>[0] = {}) {
  const view = render(<Deck {...props} />)
  const root = view.container.firstElementChild as HTMLElement
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  return { ...view, root }
}

function fullscreen(value: HTMLElement | null) {
  Object.defineProperty(document, 'fullscreenElement', {
    configurable: true,
    value,
  })
  fireEvent(document, new Event('fullscreenchange'))
}

const key = (target: HTMLElement, value: string, extra?: KeyboardEventInit) =>
  fireEvent.keyDown(target, { key: value, ...extra })
const main = (root: HTMLElement) =>
  within(root).queryByRole('group', { name: 'Presentation controls' })
const tools = (root: HTMLElement) =>
  within(root).queryByRole('group', { name: 'Presentation tools' })
const button = (root: HTMLElement, name: string) =>
  within(root).getByRole('button', { name })

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  Reflect.deleteProperty(document, 'fullscreenElement')
  Reflect.deleteProperty(document, 'exitFullscreen')
})

test('entering fullscreen starts immersive and edges never reveal controls', async () => {
  const { root } = await setup()
  expect(key(root, 'n')).toBe(true)
  fullscreen(root)
  expect(main(root)).toBeNull()
  expect(tools(root)).toBeNull()
  expect(
    root.querySelector('[aria-label="Presentation controls"]'),
  ).toHaveAttribute('inert')
  vi.useFakeTimers()
  vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 1000, 600),
  )
  for (const [clientX, clientY] of [
    [500, 594],
    [500, 0],
    [1, 300],
    [999, 300],
  ])
    fireEvent.pointerMove(root, {
      clientX,
      clientY,
      pointerType: 'mouse',
      pointerId: 1,
    })
  fireEvent.pointerDown(root, {
    clientX: 500,
    clientY: 594,
    pointerType: 'touch',
    pointerId: 2,
    isPrimary: true,
    buttons: 1,
  })
  act(() => vi.advanceTimersByTime(6000))
  expect(main(root)).toBeNull()
  expect(tools(root)).toBeNull()
})

test('N and T toggle independently, keep open controls visible, and preserve the viewport and current slide', async () => {
  const { root } = await setup()
  const slide = root.querySelector('section.present')
  const viewport = root.firstElementChild
  const canvas = root.querySelector('.ramis-canvas')!
  fullscreen(root)
  const layout = canvas.getAttribute('style')
  vi.useFakeTimers()
  expect(key(root, 'N')).toBe(false)
  const nav = main(root)!
  expect(nav).toBeVisible()
  expect(tools(root)).toBeNull()
  expect(button(root, 'Next slide')).toBeEnabled()
  expect(button(root, 'Exit fullscreen')).toBeEnabled()
  expect(key(root, 'n', { repeat: true })).toBe(true)
  expect(main(root)).toBe(nav)

  expect(key(root, 'T')).toBe(false)
  const panel = tools(root)!
  expect(panel).toBeVisible()
  expect(button(root, 'Pointer')).toHaveFocus()
  expect(main(root)).toBe(nav)
  act(() => vi.advanceTimersByTime(6000))
  expect(panel).toBeVisible()
  expect(nav).toBeVisible()
  key(button(root, 'Pointer'), 'n')
  expect(main(root)).toBeNull()
  expect(tools(root)).toBe(panel)
  key(button(root, 'Pointer'), 't')
  expect(tools(root)).toBeNull()
  expect(root).toHaveFocus()
  expect(panel).toHaveAttribute('inert')
  expect(root.firstElementChild).toBe(viewport)
  expect(root.querySelector('section.present')).toBe(slide)
  expect(canvas).toHaveAttribute('style', layout)

  key(root, 't')
  expect(tools(root)).toBeVisible()
  expect(main(root)).toBeNull()
  fullscreen(null)
  expect(main(root)).toBeVisible()
  fullscreen(root)
  expect(main(root)).toBeNull()
  expect(tools(root)).toBeNull()
})

test('navigation tools button toggles the same toolbar and fullscreen menu and editor keep their own keys', async () => {
  const { root } = await setup()
  fullscreen(root)
  key(root, 'n')
  const toggle = button(root, 'Toggle presentation tools')
  fireEvent.click(toggle)
  expect(tools(root)).toBeVisible()
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
  fireEvent.click(toggle)
  expect(tools(root)).toBeNull()
  const exiting = root.querySelector('.ramis-tools-panel')!
  expect(exiting).toHaveAttribute('data-exiting')
  expect(exiting).toHaveAttribute('inert')
  // React uses the prefixed event in jsdom, which has no AnimationEvent constructor.
  fireEvent(exiting, new Event('webkitAnimationEnd', { bubbles: true }))
  expect(exiting).not.toHaveAttribute('data-exiting')
  fireEvent.click(button(root, 'Go to slide'))
  const items = within(root).getAllByRole('menuitemradio')
  key(items[0] as HTMLElement, 'ArrowRight')
  expect(items[1]).toHaveFocus()
  expect(button(root, 'Edit slide number, current slide 1')).toBeInTheDocument()
  fireEvent.click(items[1])
  fireEvent.click(button(root, 'Edit slide number, current slide 2'))
  const input = within(root).getByRole<HTMLInputElement>('textbox', {
    name: 'Slide number',
  })
  for (const k of ['n', 't', 'ArrowLeft', 'ArrowRight'])
    expect(key(input, k)).toBe(true)
  expect(main(root)).toBeVisible()
  expect(tools(root)).toBeNull()
  expect(input).toHaveFocus()
})

test('fullscreen panels replace each other without hiding the navigation toolbar', async () => {
  const { root } = await setup()
  fullscreen(root)
  key(root, 't')
  expect(main(root)).toBeNull()
  expect(tools(root)).toBeVisible()
  key(root, 'n')
  const nav = main(root)!
  const theme = within(nav).getByRole('button', { name: /^Theme:/ })
  const slides = button(root, 'Go to slide')
  const toggle = button(root, 'Toggle presentation tools')
  expect(toggle).toHaveAttribute('aria-expanded', 'true')

  fireEvent.click(theme)
  expect(tools(root)).toBeNull()
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  expect(theme).toHaveAttribute('aria-expanded', 'true')
  key(slides, 'ArrowDown')
  expect(theme).toHaveAttribute('aria-expanded', 'false')
  const item = within(nav).getByRole('menuitemradio', { checked: true })
  expect(item).toHaveFocus()
  key(item, 't')
  expect(slides).toHaveAttribute('aria-expanded', 'false')
  expect(within(nav).queryByRole('menu')).toBeNull()
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
  expect(button(root, 'Pointer')).toHaveFocus()
  expect(main(root)).toBe(nav)
})

test('the fullscreen controls respect showToolbar and enabled independently', async () => {
  const { root, rerender } = await setup({ showToolbar: false })
  fullscreen(root)
  expect(key(root, 'n')).toBe(true)
  key(root, 't')
  expect(tools(root)).toBeVisible()
  expect(main(root)).toBeNull()
  rerender(<Deck enabled={false} />)
  expect(tools(root)).toBeNull()
  expect(key(root, 't')).toBe(true)
  expect(key(root, 'n')).toBe(false)
  expect(main(root)).toBeVisible()
  expect(within(root).queryByLabelText('Toggle presentation tools')).toBeNull()
})

test('a fullscreen panel suspends toolbar actions and restores explicit visibility when dismissed', async () => {
  const { root } = await setup()
  fullscreen(root)
  key(root, 'n')
  key(root, 't')
  fireEvent.click(button(root, 'More information'))
  expect(main(root)).toBeNull()
  expect(tools(root)).toBeNull()
  expect(key(button(root, 'Panel action'), 'n')).toBe(true)
  expect(key(button(root, 'Panel action'), 't')).toBe(true)
  fireEvent.click(button(root, 'Close details'))
  expect(main(root)).toBeVisible()
  expect(tools(root)).toBeVisible()
})

test('a toolbar carried across fullscreen releases its hidden inert state on return', async () => {
  const { root } = await setup()
  fireEvent.click(button(root, 'Toggle presentation tools'))
  const panel = tools(root)!
  fullscreen(root)
  expect(panel).toHaveAttribute('inert')
  fullscreen(null)
  expect(tools(root)).toBe(panel)
  expect(panel).not.toHaveAttribute('inert')
  fireEvent.click(button(root, 'Eraser'))
  expect(button(root, 'Eraser')).toHaveAttribute('aria-pressed', 'true')
})
