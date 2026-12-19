// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { StrictMode, useState } from 'react'
import type { ReactNode } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import {
  DetailPanel,
  InfoTrigger,
  Presentation,
  Slide,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../src'
import type { TabsProps } from '../src'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function Counter() {
  const [count, setCount] = useState(0)
  return <button onClick={() => setCount(count + 1)}>Count {count}</button>
}

function Example({
  label = 'Messages',
  children = <Counter />,
  disabled = false,
  ...props
}: TabsProps & { label?: string; disabled?: boolean }) {
  return (
    <Tabs {...props}>
      <TabsList aria-label={label} className="custom-list">
        <div>
          <TabsTrigger value="request" disabled={disabled}>
            <svg aria-hidden />
            Request
          </TabsTrigger>
        </div>
        <TabsTrigger value="unavailable" disabled>
          Unavailable
        </TabsTrigger>
        <TabsTrigger value="response">Response</TabsTrigger>
      </TabsList>
      <TabsContent value="request" className="custom-panel">
        {children}
      </TabsContent>
      <TabsContent value="response">
        <img src="/response.png" alt="Order response" />
      </TabsContent>
    </Tabs>
  )
}

function tab(name: string) {
  return screen.getByRole('tab', { name })
}

test.each([
  [undefined, 'underline'],
  ['underline', 'underline'],
  ['pills', 'pills'],
  ['bordered', 'bordered'],
] as const)(
  'renders %s with scoped customization and ARIA links',
  (variant, expected) => {
    const { container } = render(
      <Example
        variant={variant}
        className="custom-tabs"
        style={{ maxWidth: 450, '--ramis-tabs-font-size': '18px' }}
      />,
    )
    const list = screen.getByRole('tablist', { name: 'Messages' })
    expect(container.firstElementChild).toHaveClass('custom-tabs')
    expect(container.firstElementChild).toHaveStyle({
      maxWidth: '450px',
      '--ramis-tabs-font-size': '18px',
    })
    expect(container.firstElementChild).toHaveAttribute(
      'data-variant',
      expected,
    )
    expect(list).toHaveClass('custom-list')
    expect(list).toHaveAttribute('data-variant', expected)
    const request = tab('Request')
    const response = tab('Response')
    const panel = screen.getByRole('tabpanel', { name: 'Request' })
    expect(request.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(request).toHaveAttribute('aria-selected', 'true')
    expect(request).toHaveAttribute('aria-controls', panel.id)
    expect(panel).toHaveAttribute('aria-labelledby', request.id)
    expect(panel).toHaveClass('custom-panel')
    expect(response).toHaveAttribute('aria-selected', 'false')
    const inactive = document.getElementById(
      response.getAttribute('aria-controls')!,
    )
    expect(inactive).toHaveAttribute('aria-labelledby', response.id)
    expect(inactive).toHaveAttribute('hidden')
    expect(inactive).toHaveAttribute('inert')
    expect(inactive).toHaveAttribute('aria-hidden', 'true')
    expect(inactive).toHaveAttribute('tabindex', '-1')
    expect(inactive).not.toBeVisible()
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.getByAltText('Order response')).toBeInTheDocument()
  },
)

test('selects an uncontrolled default and fires callbacks only for new enabled choices', () => {
  const change = vi.fn()
  render(<Example defaultValue="response" onValueChange={change} />)
  expect(tab('Response')).toHaveAttribute('aria-selected', 'true')
  expect(tab('Unavailable')).toBeDisabled()
  fireEvent.click(tab('Unavailable'))
  fireEvent.click(tab('Response'))
  expect(change).not.toHaveBeenCalled()
  fireEvent.click(tab('Request'))
  expect(tab('Request')).toHaveAttribute('aria-selected', 'true')
  expect(change.mock.calls).toEqual([['request']])
})

test('takes controlled selection from the parent and falls back from unavailable values', async () => {
  const change = vi.fn()
  const { rerender } = render(
    <Example value="request" onValueChange={change} />,
  )
  fireEvent.click(tab('Response'))
  expect(change.mock.calls).toEqual([['response']])
  expect(tab('Request')).toHaveAttribute('aria-selected', 'true')
  rerender(<Example value="response" onValueChange={change} />)
  expect(tab('Response')).toHaveAttribute('aria-selected', 'true')
  for (const value of ['missing', 'unavailable']) {
    rerender(<Example value={value} onValueChange={change} />)
    expect(tab('Request')).toHaveAttribute('aria-selected', 'true')
  }
  rerender(<Example value="request" disabled onValueChange={change} />)
  await waitFor(() =>
    expect(tab('Response')).toHaveAttribute('aria-selected', 'true'),
  )
  expect(change).toHaveBeenCalledOnce()
})

test('handles empty lists and tracks the first enabled tab as wrapped triggers change', async () => {
  function Triggers() {
    const [order, setOrder] = useState<string[]>([])
    return (
      <>
        <button onClick={() => setOrder(['a', 'b'])}>Add</button>
        <button onClick={() => setOrder(['b', 'a'])}>Reverse</button>
        <TabsList aria-label="Dynamic">
          <TabsTrigger value="disabled" disabled>
            Disabled
          </TabsTrigger>
          {order.map((value) => (
            <TabsTrigger key={value} value={value}>
              {value}
            </TabsTrigger>
          ))}
        </TabsList>
      </>
    )
  }
  render(
    <StrictMode>
      <Tabs>
        <Triggers />
        <TabsContent value="a">Alpha</TabsContent>
        <TabsContent value="b">Beta</TabsContent>
      </Tabs>
    </StrictMode>,
  )
  expect(screen.queryByRole('tabpanel')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Add' }))
  await waitFor(() =>
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Alpha'),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Reverse' }))
  await waitFor(() =>
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Beta'),
  )
})

test('preserves child state and keeps nested and sibling tabs independent', () => {
  render(
    <>
      <Example label="Outer">
        <Example label="Inner" variant="bordered" />
      </Example>
      <Example label="Sibling" />
    </>,
  )
  const list = (name: string) => within(screen.getByRole('tablist', { name }))
  const outer = list('Outer')
  const inner = list('Inner')
  const sibling = list('Sibling')
  const requests = [outer, inner, sibling].map((scope) =>
    scope.getByRole('tab', { name: 'Request' }),
  )
  expect(new Set(requests.map((trigger) => trigger.id)).size).toBe(3)
  expect(
    new Set(requests.map((trigger) => trigger.getAttribute('aria-controls')))
      .size,
  ).toBe(3)
  const counter = within(
    document.getElementById(requests[1].getAttribute('aria-controls')!)!,
  ).getByRole('button', { name: 'Count 0' })
  fireEvent.click(counter)
  fireEvent.click(inner.getByRole('tab', { name: 'Response' }))
  fireEvent.click(outer.getByRole('tab', { name: 'Response' }))
  expect(screen.queryByRole('tablist', { name: 'Inner' })).toBeNull()
  expect(requests[2]).toHaveAttribute('aria-selected', 'true')
  fireEvent.click(requests[0])
  expect(inner.getByRole('tab', { name: 'Response' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  fireEvent.click(requests[1])
  expect(counter).toHaveTextContent('Count 1')
  expect(counter).toBeVisible()
})

test('supports standalone arrows, Home and End with roving focus and skips disabled triggers', () => {
  render(<Example />)
  const request = tab('Request')
  const response = tab('Response')
  expect(response.tabIndex).toBe(-1)
  act(() => request.focus())
  for (const [key, destination] of [
    ['ArrowRight', response],
    ['ArrowRight', request],
    ['End', response],
    ['Home', request],
    ['ArrowLeft', response],
  ] as const) {
    expect(fireEvent.keyDown(document.activeElement!, { key })).toBe(false)
    expect(destination).toHaveFocus()
    expect(destination).toHaveAttribute('aria-selected', 'true')
    expect(destination.tabIndex).toBe(0)
  }
})

async function deck(children: ReactNode) {
  const { container } = render(
    <Presentation>
      <Slide title="First">{children}</Slide>
      <Slide title="Second">Next slide</Slide>
    </Presentation>,
  )
  const root = container.firstElementChild!
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  return root
}

test('leaves native button activation and focus intact and reserves only horizontal arrows for slide navigation', async () => {
  const root = await deck(<Example />)
  const request = tab('Request')
  const response = tab('Response')
  expect(request.tabIndex).toBe(0)
  expect(response.tabIndex).toBe(0)
  act(() => response.focus())
  for (const key of [
    'Home',
    'End',
    'PageUp',
    'PageDown',
    'Tab',
    'Enter',
    ' ',
  ]) {
    expect(fireEvent.keyDown(response, { key })).toBe(true)
    expect(screen.getByLabelText('First')).toHaveClass('present')
  }
  // jsdom does not synthesize the native keyboard click for a focused button.
  fireEvent.click(response, { detail: 0 })
  expect(response).toHaveAttribute('aria-selected', 'true')
  expect(fireEvent.keyDown(response, { key: 'ArrowRight' })).toBe(false)
  expect(screen.getByLabelText('Second')).toHaveClass('present')
  fireEvent.keyDown(root, { key: 'ArrowLeft' })
  expect(screen.getByLabelText('First')).toHaveClass('present')
  expect(response).toHaveAttribute('aria-selected', 'true')
})

test('tabs inside DetailPanel preserve modal keyboard filtering and selection across close', async () => {
  await deck(
    <>
      <InfoTrigger target="detail">Details</InfoTrigger>
      <DetailPanel id="detail" title="Order details">
        <Example>
          <input aria-label="Notes" />
        </Example>
      </DetailPanel>
    </>,
  )
  const open = screen.getByRole('button', { name: 'Details' })
  fireEvent.click(open)
  const notes = screen.getByRole('textbox', { name: 'Notes' })
  fireEvent.change(notes, { target: { value: 'Draft' } })
  fireEvent.keyDown(notes, { key: 'ArrowRight' })
  fireEvent.keyDown(tab('Request'), { key: 'ArrowRight' })
  expect(screen.getByLabelText('First')).toHaveClass('present')
  expect(tab('Request')).toHaveAttribute('aria-selected', 'true')
  fireEvent.click(tab('Response'))
  fireEvent.click(tab('Request'))
  expect(notes).toHaveValue('Draft')
  fireEvent.click(tab('Response'))
  fireEvent.keyDown(tab('Response'), { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(open).toHaveFocus()
  fireEvent.click(open)
  expect(tab('Response')).toHaveAttribute('aria-selected', 'true')
  fireEvent.click(tab('Request'))
  expect(screen.getByRole('textbox', { name: 'Notes' })).toBe(notes)
  expect(notes).toHaveValue('Draft')
})

test('disconnects trigger observation when unmounted', () => {
  const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect')
  const { unmount } = render(<Example />)
  unmount()
  expect(disconnect).toHaveBeenCalledOnce()
})
