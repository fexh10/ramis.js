// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { createRef, StrictMode } from 'react'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import {
  DetailPanel,
  InfoTrigger,
  Presentation,
  Slide,
  usePresentation,
} from '../src'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  Reflect.deleteProperty(document, 'fullscreenElement')
})

function Next() {
  const { next } = usePresentation()
  return <button onClick={next}>Continue</button>
}
const ref = createRef<HTMLButtonElement>()
const clicked = vi.fn()
function deck(panel = true, trigger = true, duplicate = false) {
  return (
    <StrictMode>
      <Presentation>
        <Slide title="First">
          {trigger && <InfoTrigger target="a" />}
          <InfoTrigger target="a" className="extra">
            <button ref={ref} className="original" onClick={clicked}>
              Explore
            </button>
          </InfoTrigger>
          {panel && (
            <DetailPanel id="a" title="Architecture">
              <input />
              <Next />
            </DetailPanel>
          )}
          {duplicate && <DetailPanel id="a">Fallback</DetailPanel>}
        </Slide>
        <Slide title="Second" />
      </Presentation>
    </StrictMode>
  )
}
async function mount() {
  const view = render(deck())
  const root = view.container.firstElementChild as HTMLElement
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  return { ...view, root, icon: screen.getByLabelText('More information') }
}
const dialog = () => screen.getByRole('dialog', { name: 'Architecture' })
const close = () => screen.getByLabelText('Close details')

test('Strict Mode registration, root portal, focus cycle and dismissal', async () => {
  const { root, icon } = await mount()
  expect(icon.querySelector('svg')).toBeTruthy()
  fireEvent.click(icon)
  expect(dialog().parentElement?.parentElement).toBe(root)
  expect(dialog().closest('.ramis-canvas')).toBeNull()
  expect(dialog()).toHaveAttribute('aria-modal', 'true')
  expect(root.querySelector('.ramis-viewport')).toHaveAttribute('inert')
  expect(close()).toHaveFocus()
  fireEvent.keyDown(close(), { key: 'Tab', shiftKey: true })
  expect(screen.getByText('Continue')).toHaveFocus()
  fireEvent.keyDown(document.activeElement!, { key: 'Tab' })
  expect(close()).toHaveFocus()
  fireEvent.click(dialog())
  fireEvent.click(close())
  expect(icon).toHaveFocus()
  expect(root.querySelector('.ramis-viewport')).not.toHaveAttribute('inert')
  const custom = screen.getByText('Explore')
  expect(ref.current).toBe(custom)
  expect(custom).toHaveClass('extra', 'original')
  expect(custom.parentElement?.closest('button')).toBeNull()
  fireEvent.click(custom)
  expect(clicked).toHaveBeenCalledOnce()
  fireEvent.click(dialog().parentElement!)
  expect(custom).toHaveFocus()
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('editable content and slide shortcuts, Escape and external navigation', async () => {
  const { root, icon } = await mount()
  const request = vi.fn()
  root.requestFullscreen = request
  fireEvent.click(icon)
  const input = screen.getByRole('textbox')
  fireEvent.change(input, { target: { value: 'abc' } })
  fireEvent.keyDown(input, { key: 'f' })
  expect(request).not.toHaveBeenCalled()
  for (const key of ['End', 'ArrowRight', 'PageDown']) {
    fireEvent.keyDown(close(), { key })
    fireEvent.keyDown(root, { key })
  }
  expect(input).toHaveValue('abc')
  expect(icon.closest('section')).toHaveClass('present')
  fireEvent.keyDown(input, { key: 'Escape' })
  expect(icon).toHaveFocus()
  fireEvent.click(icon)
  fireEvent.click(screen.getByText('Continue'))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByLabelText('Second')).toHaveClass('present')
  expect(root).toHaveFocus()
})

test('fullscreen changes keep the portal, input and focus intact', async () => {
  const { root, icon } = await mount()
  fireEvent.click(icon)
  const input = screen.getByRole('textbox')
  input.focus()
  fireEvent.change(input, { target: { value: 'state' } })
  for (const element of [root, null]) {
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      value: element,
    })
    fireEvent(document, new Event('fullscreenchange'))
    expect(!!root.querySelector('.ramis-toolbar')).toBe(!element)
    expect(screen.getByRole('textbox')).toBe(input)
    expect(input).toHaveValue('state')
    expect(input).toHaveFocus()
  }
})

test('presentations can open identical ids independently', async () => {
  const { container } = render(
    <>
      {deck()}
      {deck()}
    </>,
  )
  const [a, b] = Array.from(container.children) as HTMLElement[]
  await waitFor(() => expect(b).toHaveAttribute('aria-busy', 'false'))
  for (const root of [a, b])
    fireEvent.click(within(root).getByLabelText('More information'))
  expect(screen.getAllByRole('dialog')).toHaveLength(2)
  fireEvent.click(within(b).getByLabelText('Close details'))
  expect(a).toContainElement(dialog())
})

test('unmount cleans registrations and focus, duplicates resolve in mount order', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const { root, icon, rerender } = await mount()
  rerender(deck(true, true, true))
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('duplicate'))
  fireEvent.click(icon)
  expect(dialog()).toBeInTheDocument()
  rerender(deck(true, false, true))
  fireEvent.click(close())
  expect(root).toHaveFocus()
  fireEvent.click(screen.getByText('Explore'))
  rerender(deck(false, false, true))
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.click(screen.getByText('Explore'))
  expect(screen.getByRole('dialog', { name: 'Details' })).toHaveTextContent(
    'Fallback',
  )
  rerender(deck(false, false))
  fireEvent.click(screen.getByText('Explore'))
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('no DetailPanel'))
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('custom handlers can cancel activation and panel controls can consume Escape', async () => {
  render(
    <Presentation>
      <Slide>
        <InfoTrigger target="example">
          <button onClick={(event) => event.preventDefault()}>Cancel</button>
        </InfoTrigger>
        <InfoTrigger target="example" aria-label="Inspect" />
        <DetailPanel id="example">
          <textarea onKeyDown={(event) => event.preventDefault()} />
        </DetailPanel>
      </Slide>
    </Presentation>,
  )
  await waitFor(() =>
    expect(
      screen.getByLabelText('Next slide').closest('.ramis-root'),
    ).toHaveAttribute('aria-busy', 'false'),
  )
  fireEvent.click(screen.getByText('Cancel'))
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.click(screen.getByLabelText('Inspect'))
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' })
  expect(screen.getByRole('dialog')).toHaveAccessibleName('Details')
})

test('custom cards retain author styles and handlers and support keyboard activation', async () => {
  const click = vi.fn()
  const keydown = vi.fn()
  render(
    <Presentation>
      <Slide>
        <InfoTrigger target="card">
          <div
            className="author-card"
            style={{ padding: 14 }}
            onClick={click}
            onKeyDown={keydown}
          >
            Open card
          </div>
        </InfoTrigger>
        <InfoTrigger target="card">Read more</InfoTrigger>
        <DetailPanel id="card" title="Architecture" />
      </Slide>
    </Presentation>,
  )
  const card = await screen.findByRole('button', { name: 'Open card' })
  expect(card).toHaveAttribute('tabindex', '0')
  expect(card).toHaveAttribute('aria-haspopup', 'dialog')
  expect(card).toHaveClass('author-card', 'ramis-custom-trigger')
  expect(card).toHaveStyle({ padding: '14px' })
  expect(card.querySelector('button, svg')).toBeNull()
  const text = screen.getByRole('button', { name: 'Read more' })
  expect(text).not.toHaveClass('ramis-info-trigger')
  expect(text.querySelector('svg')).toBeNull()
  fireEvent.keyDown(card, { key: 'Enter' })
  expect(dialog()).toBeInTheDocument()
  fireEvent.click(close())
  expect(card).toHaveFocus()
  expect(fireEvent.keyDown(card, { key: ' ' })).toBe(false)
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.keyUp(card, { key: ' ' })
  expect(dialog()).toBeInTheDocument()
  expect(click).toHaveBeenCalledTimes(2)
  expect(keydown).toHaveBeenCalledTimes(2)
})

test('custom icons are decorative and never override custom children', async () => {
  const icon = <span>Diagram symbol</span>
  render(
    <Presentation>
      <Slide>
        <InfoTrigger target="a" icon={icon} />
        <InfoTrigger target="a" icon={icon}>
          <button>Show details</button>
        </InfoTrigger>
        <InfoTrigger target="a" icon={icon}>
          Read more
        </InfoTrigger>
        <DetailPanel id="a" title="Architecture" />
      </Slide>
    </Presentation>,
  )
  const trigger = await screen.findByRole('button', {
    name: 'More information',
  })
  expect(trigger).toContainElement(screen.getByText('Diagram symbol'))
  expect(trigger.querySelector('svg')).toBeNull()
  expect(
    screen.getByText('Diagram symbol').closest('[aria-hidden="true"]'),
  ).toBeTruthy()
  expect(
    screen.getByRole('button', { name: 'Show details' }).childElementCount,
  ).toBe(0)
  expect(
    screen.getByRole('button', { name: 'Read more' }).childElementCount,
  ).toBe(0)
  fireEvent.click(trigger)
  expect(dialog()).toBeInTheDocument()
})
