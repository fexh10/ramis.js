// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { createRef, StrictMode, useLayoutEffect, useState } from 'react'
import {
  act,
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
  Fragment,
  InfoTrigger,
  Presentation,
  Slide,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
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
const close = () => screen.getByRole('button', { name: 'Close details' })

test.each(['embedded', 'fullscreen'])(
  'mounts on first open and keeps closed content inert in %s mode',
  async (mode) => {
    const mounted = vi.fn()
    const unmounted = vi.fn()
    function Content() {
      const [value, setValue] = useState('')
      useLayoutEffect(() => {
        mounted()
        return unmounted
      }, [])
      return (
        <>
          <input
            aria-label="Controlled notes"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          <input aria-label="Uncontrolled notes" defaultValue="Initial" />
        </>
      )
    }

    const { container, unmount } = render(
      <Presentation>
        <Slide title="First">
          <InfoTrigger target="notes">Open notes</InfoTrigger>
          <DetailPanel id="notes" title="Notes">
            <Content />
          </DetailPanel>
        </Slide>
        <Slide title="Second" />
      </Presentation>,
    )
    const root = container.firstElementChild as HTMLElement
    await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
    const open = screen.getByRole('button', { name: 'Open notes' })
    expect(mounted).not.toHaveBeenCalled()
    expect(root.querySelector('.ramis-overlay')).toBeNull()
    fireEvent.click(open)
    const controlled = screen.getByRole('textbox', { name: 'Controlled notes' })
    const uncontrolled = screen.getByRole('textbox', {
      name: 'Uncontrolled notes',
    })
    const overlay = controlled.closest('.ramis-overlay')!
    expect(overlay.parentElement).toBe(root)
    expect(mounted).toHaveBeenCalledOnce()
    fireEvent.change(controlled, { target: { value: 'Controlled draft' } })
    fireEvent.change(uncontrolled, { target: { value: 'Uncontrolled draft' } })
    uncontrolled.focus()
    fireEvent.keyDown(uncontrolled, { key: 'Escape' })
    expect(open).toHaveFocus()
    expect(overlay).toHaveAttribute('hidden')
    expect(overlay).toHaveAttribute('inert')
    expect(overlay).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(unmounted).not.toHaveBeenCalled()
    expect(overlay).toContainElement(uncontrolled)
    fireEvent.keyDown(overlay.querySelector('button')!, { key: 'ArrowRight' })
    expect(screen.getByLabelText('First')).toHaveClass('present')

    if (mode === 'fullscreen') {
      screen.getByRole('button', { name: 'Next slide' }).focus()
      Object.defineProperty(document, 'fullscreenElement', {
        configurable: true,
        value: root,
      })
      fireEvent(document, new Event('fullscreenchange'))
      expect(root).toHaveFocus()
      expect(root).toHaveAttribute('data-fullscreen')
    }
    expect(fireEvent.keyDown(root, { key: 'ArrowRight' })).toBe(false)
    expect(screen.getByLabelText('Second')).toHaveClass('present')
    expect(fireEvent.keyDown(root, { key: 'ArrowLeft' })).toBe(false)
    fireEvent.click(open)
    expect(close()).toHaveFocus()
    expect(overlay).not.toHaveAttribute('inert')
    expect(overlay).not.toHaveAttribute('aria-hidden')
    expect(screen.getByRole('textbox', { name: 'Controlled notes' })).toBe(
      controlled,
    )
    expect(screen.getByRole('textbox', { name: 'Uncontrolled notes' })).toBe(
      uncontrolled,
    )
    expect(controlled).toHaveValue('Controlled draft')
    expect(uncontrolled).toHaveValue('Uncontrolled draft')
    expect(mounted).toHaveBeenCalledOnce()
    fireEvent.click(close())
    unmount()
    expect(unmounted).toHaveBeenCalledOnce()
    expect(overlay).not.toBeInTheDocument()
  },
)

test('keeps independent panel state and supports unmounting on close', async () => {
  render(
    <Presentation>
      <Slide>
        <InfoTrigger target="first">Open first</InfoTrigger>
        <InfoTrigger target="second">Open second</InfoTrigger>
        <InfoTrigger target="reset">Open reset</InfoTrigger>
        <DetailPanel id="first" title="First">
          <input defaultValue="First" />
        </DetailPanel>
        <DetailPanel id="second" title="Second">
          <input defaultValue="Second" />
        </DetailPanel>
        <DetailPanel id="reset" title="Reset" keepMounted={false}>
          <input defaultValue="Reset" />
        </DetailPanel>
      </Slide>
    </Presentation>,
  )
  const first = await screen.findByRole('button', { name: 'Open first' })
  const second = screen.getByRole('button', { name: 'Open second' })
  const reset = screen.getByRole('button', { name: 'Open reset' })
  for (const [trigger, name] of [
    [first, 'First'],
    [second, 'Second'],
    [reset, 'Reset'],
  ] as const) {
    fireEvent.click(trigger)
    const panel = screen.getByRole('dialog', { name })
    const input = within(panel).getByRole('textbox')
    expect(input).toHaveValue(name)
    fireEvent.change(input, { target: { value: `${name} draft` } })
    fireEvent.click(close())
    if (trigger === reset) expect(panel).not.toBeInTheDocument()
  }
  for (const [trigger, value] of [
    [second, 'Second draft'],
    [first, 'First draft'],
    [reset, 'Reset'],
  ] as const) {
    fireEvent.click(trigger)
    expect(screen.getByRole('textbox')).toHaveValue(value)
    fireEvent.click(close())
  }
})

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

test('contains programmatic focus and cycles through the current tab stops', async () => {
  function Content() {
    const [extra, setExtra] = useState(false)
    return (
      <>
        <button onClick={() => setExtra(!extra)}>Toggle fields</button>
        {extra && (
          <>
            <button disabled>Disabled</button>
            <button style={{ display: 'none' }}>Hidden</button>
            <input aria-label="Added field" />
          </>
        )}
      </>
    )
  }
  const { container } = render(
    <>
      <button>Outside before</button>
      <Presentation>
        <Slide>
          <InfoTrigger target="a">Open</InfoTrigger>
          <DetailPanel id="a" title="Architecture">
            <Content />
          </DetailPanel>
        </Slide>
      </Presentation>
      <button>Outside after</button>
    </>,
  )
  await waitFor(() =>
    expect(container.querySelector('.ramis-root')).toHaveAttribute(
      'aria-busy',
      'false',
    ),
  )
  const trigger = screen.getByText('Open')
  fireEvent.click(trigger)
  expect(close()).toHaveFocus()
  for (const outside of [
    trigger,
    screen.getByText('Outside before'),
    screen.getByText('Outside after'),
  ]) {
    outside.focus()
    expect(close()).toHaveFocus()
  }
  const toggle = screen.getByText('Toggle fields')
  fireEvent.click(toggle)
  fireEvent.keyDown(close(), { key: 'Tab', shiftKey: true })
  const field = screen.getByRole('textbox', { name: 'Added field' })
  expect(field).toHaveFocus()
  fireEvent.keyDown(field, { key: 'Tab', shiftKey: true })
  expect(toggle).toHaveFocus()
  fireEvent.keyDown(toggle, { key: 'Tab' })
  expect(field).toHaveFocus()
  fireEvent.keyDown(field, { key: 'Tab' })
  expect(close()).toHaveFocus()
  field.focus()
  fireEvent.click(toggle)
  await waitFor(() => expect(close()).toHaveFocus())
  fireEvent.keyDown(close(), { key: 'Tab', shiftKey: true })
  expect(toggle).toHaveFocus()
})

test('uses the dialog itself when no descendants can receive Tab focus', async () => {
  const { icon } = await mount()
  fireEvent.click(icon)
  for (const element of dialog().querySelectorAll<HTMLElement>(
    'button, input, [tabindex]',
  ))
    element.tabIndex = -1
  for (const shiftKey of [false, true]) {
    fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey })
    expect(dialog()).toHaveFocus()
  }
  icon.focus()
  expect(dialog()).toHaveFocus()
  fireEvent.keyDown(dialog(), { key: 'Escape' })
  expect(icon).toHaveFocus()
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
  fireEvent.keyDown(root, { key: 'ArrowLeft' })
  fireEvent.click(icon)
  expect(screen.getByRole('textbox')).toBe(input)
  expect(input).toHaveValue('abc')
})

test.each(['embedded', 'fullscreen'])(
  'allows a pointer focus handoff to a panel input in %s mode',
  async (mode) => {
    const { root, icon } = await mount()
    if (mode === 'fullscreen') {
      Object.defineProperty(document, 'fullscreenElement', {
        configurable: true,
        value: root,
      })
      fireEvent(document, new Event('fullscreenchange'))
    }
    fireEvent.click(icon)
    const input = screen.getByRole<HTMLInputElement>('textbox')
    expect(close()).toHaveFocus()

    // Safari can run microtasks between blurring the old control and
    // focusing the pointer target. Focus recovery must wait for the handoff.
    await act(async () => {
      close().blur()
      await Promise.resolve()
      expect(document.body).toHaveFocus()
      input.focus()
    })
    fireEvent.click(input)
    expect(input).toHaveFocus()
    fireEvent.input(input, { target: { value: 'editing' } })
    input.setSelectionRange(1, 4)
    expect(input).toHaveValue('editing')
    expect(input.selectionStart).toBe(1)
    expect(input.selectionEnd).toBe(4)
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(screen.getByText('Continue')).toHaveFocus()
    expect(
      fireEvent.keyDown(document.activeElement!, {
        key: 'Tab',
        shiftKey: true,
      }),
    ).toBe(false)
    expect(input).toHaveFocus()
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(icon).toHaveFocus()
  },
)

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

test.each(['embedded', 'fullscreen'])(
  'custom controls stay mounted and inert behind an open detail panel in %s mode',
  async (mode) => {
    function Controls() {
      const [count, setCount] = useState(0)
      return (
        <div>
          <InfoTrigger target="a">Open from controls</InfoTrigger>
          <button onClick={() => setCount(count + 1)}>Count {count}</button>
        </div>
      )
    }

    const { container } = render(
      <>
        <Presentation controls={<Controls />}>
          <Slide title="First">
            <DetailPanel id="a" title="Architecture">
              <Next />
            </DetailPanel>
          </Slide>
          <Slide title="Second" />
        </Presentation>
        <Presentation controls={<button>Other deck control</button>}>
          <Slide>Other deck</Slide>
        </Presentation>
      </>,
    )
    const root = container.firstElementChild as HTMLElement
    await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
    if (mode === 'fullscreen') {
      Object.defineProperty(document, 'fullscreenElement', {
        configurable: true,
        value: root,
      })
      fireEvent(document, new Event('fullscreenchange'))
      expect(root).toHaveAttribute('data-fullscreen')
    }

    const trigger = screen.getByRole('button', { name: 'Open from controls' })
    const counter = screen.getByRole('button', { name: 'Count 0' })
    const other = screen.getByRole('button', { name: 'Other deck control' })
    fireEvent.click(counter)
    fireEvent.click(trigger)
    expect(dialog()).toBeInTheDocument()
    expect(counter.closest('[inert]')).toBeInTheDocument()
    expect(trigger.closest('[inert]')).toBeInTheDocument()
    expect(other.closest('[inert]')).toBeNull()
    counter.focus()
    expect(close()).toHaveFocus()
    fireEvent.keyDown(close(), { key: 'Tab' })
    expect(dialog().contains(document.activeElement)).toBe(true)
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(trigger).toHaveFocus()
    expect(counter.closest('[inert]')).toBeNull()
    expect(screen.getByRole('button', { name: 'Count 1' })).toBe(counter)
    fireEvent.click(counter)
    expect(counter).toHaveTextContent('Count 2')
  },
)

test('custom controls added during an open panel are immediately inert', async () => {
  function Scene({ showControls }: { showControls: boolean }) {
    return (
      <Presentation controls={showControls && <button>Added control</button>}>
        <Slide>
          <InfoTrigger target="a">Open details</InfoTrigger>
          <DetailPanel id="a" title="Architecture">
            Details
          </DetailPanel>
        </Slide>
      </Presentation>
    )
  }
  const { container, rerender } = render(<Scene showControls={false} />)
  await waitFor(() =>
    expect(container.firstElementChild).toHaveAttribute('aria-busy', 'false'),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Open details' }))
  rerender(<Scene showControls />)
  const control = screen.getByText('Added control')
  expect(control.closest('[inert]')).toBeInTheDocument()
  fireEvent.click(close())
  expect(control.closest('[inert]')).toBeNull()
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
  const aClose = within(a).getByLabelText('Close details')
  const bClose = within(b).getByLabelText('Close details')
  aClose.focus()
  expect(bClose).toHaveFocus()
  fireEvent.keyDown(aClose, { key: 'Escape' })
  expect(screen.getAllByRole('dialog')).toHaveLength(2)
  fireEvent.click(within(b).getByLabelText('Close details'))
  expect(a).toContainElement(dialog())
  expect(aClose).toHaveFocus()
})

test('unmount cleans registrations and focus, duplicates resolve in mount order', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const { root, icon, rerender } = await mount()
  rerender(deck(true, true, true))
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('duplicate'))
  fireEvent.click(icon)
  expect(dialog()).toBeInTheDocument()
  rerender(deck(true, false, true))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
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

test('public navigation closes a trigger hidden by a fragment on the same slide', async () => {
  let navigation!: ReturnType<typeof usePresentation>
  function Controls() {
    const state = usePresentation()
    useLayoutEffect(() => {
      navigation = state
    }, [state])
    return null
  }
  const { container } = render(
    <Presentation>
      <Controls />
      <Slide title="First">
        <Fragment>
          <InfoTrigger target="a">Revealed</InfoTrigger>
        </Fragment>
        <Fragment effect="fade-out">
          <InfoTrigger target="a">Fades out</InfoTrigger>
        </Fragment>
        <DetailPanel id="a" title="Architecture" />
      </Slide>
      <Slide title="Second" />
    </Presentation>,
  )
  const root = container.firstElementChild
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  act(() => navigation.next())
  fireEvent.click(screen.getByText('Revealed'))
  act(() => navigation.next())
  expect(dialog()).toBeInTheDocument()
  act(() => navigation.previous())
  expect(dialog()).toBeInTheDocument()
  act(() => navigation.previous())
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(root).toHaveFocus()
  expect(navigation.currentIndex).toBe(0)
  fireEvent.click(screen.getByText('Fades out'))
  expect(dialog()).toBeInTheDocument()
  act(() => {
    navigation.next()
    navigation.next()
  })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(root).toHaveFocus()
  expect(navigation.currentIndex).toBe(0)
})

test('closes when the trigger tab becomes inactive or its ancestor is CSS-hidden', async () => {
  const { container } = render(
    <Presentation>
      <Slide>
        <Tabs defaultValue="shown">
          <TabsList aria-label="Examples">
            <TabsTrigger value="shown">Shown</TabsTrigger>
            <TabsTrigger value="other">Other</TabsTrigger>
          </TabsList>
          <TabsContent value="shown">
            <div data-trigger-wrapper>
              <InfoTrigger target="a">Open</InfoTrigger>
            </div>
          </TabsContent>
          <TabsContent value="other" />
        </Tabs>
        <DetailPanel id="a" title="Architecture" />
      </Slide>
    </Presentation>,
  )
  const root = container.firstElementChild
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  const trigger = screen.getByText('Open')
  fireEvent.click(trigger)
  fireEvent.click(screen.getByRole('tab', { name: 'Other' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(root).toHaveFocus()
  fireEvent.click(screen.getByRole('tab', { name: 'Shown' }))
  fireEvent.click(trigger)
  trigger.parentElement!.style.display = 'none'
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(root).toHaveFocus()
})

test('disconnects the overlay observer and removes document focus listeners on close and unmount', async () => {
  const { root, icon, unmount } = await mount()
  const add = vi.spyOn(document, 'addEventListener')
  const remove = vi.spyOn(document, 'removeEventListener')
  const observe = vi.spyOn(MutationObserver.prototype, 'observe')
  const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect')
  for (const dismiss of [() => fireEvent.click(close()), unmount]) {
    add.mockClear()
    remove.mockClear()
    observe.mockClear()
    disconnect.mockClear()
    fireEvent.click(icon)
    const listeners = add.mock.calls.filter(
      ([type]) => type === 'focusin' || type === 'focusout',
    )
    const observers = observe.mock.contexts.filter((_, index) => {
      const [target, options] = observe.mock.calls[index]
      return (
        target === root && options?.attributeFilter?.includes('aria-disabled')
      )
    })
    expect(listeners.map(([type]) => type)).toEqual(
      expect.arrayContaining(['focusin', 'focusout']),
    )
    expect(observers.length).toBeGreaterThan(0)
    dismiss()
    for (const listener of listeners)
      expect(remove).toHaveBeenCalledWith(...listener)
    for (const observer of observers)
      expect(disconnect.mock.contexts).toContain(observer)
    const outside = document.createElement('button')
    document.body.append(outside)
    outside.focus()
    expect(outside).toHaveFocus()
    outside.remove()
  }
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
