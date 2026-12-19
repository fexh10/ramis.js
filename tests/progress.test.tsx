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
import { afterEach, expect, test, vi } from 'vitest'
import {
  DetailPanel,
  Fragment,
  InfoTrigger,
  Presentation,
  Slide,
  SlideGroup,
  usePresentation,
} from '../src'

afterEach(() => {
  cleanup()
  Reflect.deleteProperty(document, 'fullscreenElement')
})

const progress = () => screen.getByRole('slider', { name: 'Slide progress' })

function expectPosition(bar: HTMLElement, current: number, total: number) {
  expect(bar).toHaveAttribute('aria-valuemin', '1')
  expect(bar).toHaveAttribute('aria-valuemax', String(total))
  expect(bar).toHaveAttribute('aria-valuenow', String(current))
  expect(bar).toHaveAttribute('aria-valuetext', `Slide ${current} of ${total}`)
}

test('the progress slider seeks by slide and consumes its keys even at the boundaries', async () => {
  const { container } = render(
    <Presentation
      progress
      keyboardShortcuts={{ next: ['ArrowRight', 'ArrowUp'] }}
    >
      <Slide>
        First <Fragment>First fragment</Fragment>
      </Slide>
      <Slide>Middle</Slide>
      <Slide>
        Last <Fragment>Last fragment</Fragment>
      </Slide>
    </Presentation>,
  )
  const bar = await screen.findByRole('slider', { name: 'Slide progress' })
  const onDeckKeyDown = vi.fn()
  container.firstElementChild!.addEventListener('keydown', onDeckKeyDown)
  expect(bar).toHaveAttribute('tabindex', '0')
  bar.focus()
  expect(bar).toHaveFocus()
  expectPosition(bar, 1, 3)
  expect(screen.getByText('First fragment')).not.toHaveClass('visible')

  for (const [key, position] of [
    ['ArrowLeft', 1],
    ['ArrowRight', 2],
    ['ArrowUp', 3],
    ['ArrowRight', 3],
    ['ArrowDown', 2],
    ['ArrowLeft', 1],
    ['End', 3],
    ['Home', 1],
  ] as const) {
    expect(fireEvent.keyDown(bar, { key })).toBe(false)
    expectPosition(bar, position, 3)
    expect(bar).toHaveFocus()
    if (key === 'ArrowRight' && position === 3)
      expect(screen.getByText('Last fragment')).not.toHaveClass('visible')
  }
  expect(onDeckKeyDown).not.toHaveBeenCalled()

  fireEvent.keyDown(bar, { key: 'Tab' })
  expect(onDeckKeyDown).toHaveBeenCalledOnce()
})

function Jump() {
  const { goTo } = usePresentation()
  return <button onClick={() => goTo(1)}>Jump to middle</button>
}

test('position follows programmatic navigation, reordering and slide removal', async () => {
  function deck(ids: string[]) {
    return (
      <Presentation progress controls={<Jump />}>
        <SlideGroup>
          {ids.map((id) => (
            <Slide key={id} id={id} title={id}>
              <section>Section within {id}</section>
            </Slide>
          ))}
        </SlideGroup>
      </Presentation>
    )
  }
  const { container, rerender } = render(deck(['first', 'middle', 'last']))
  const root = container.firstElementChild
  const bar = await screen.findByRole('slider', { name: 'Slide progress' })
  fireEvent.click(screen.getByRole('button', { name: 'Jump to middle' }))
  expectPosition(bar, 2, 3)

  bar.focus()
  rerender(deck(['middle', 'last', 'first', 'new']))
  await waitFor(() => expectPosition(bar, 1, 4))
  expect(bar).toHaveFocus()
  expect(root?.querySelector('section.present')).toHaveAttribute('id', 'middle')

  rerender(deck(['middle']))
  await waitFor(() => expect(screen.queryByRole('slider')).toBeNull())
  expect(bar).not.toHaveAttribute('tabindex')
  expect(bar).toHaveAttribute('aria-hidden', 'true')
  expect(root).toHaveFocus()

  rerender(deck([]))
  await waitFor(() => expect(root).toHaveAttribute('data-ramis-empty', 'true'))
  expect(screen.queryByRole('slider')).toBeNull()

  rerender(deck(['first', 'middle']))
  await waitFor(() => expectPosition(progress(), 1, 2))
  expect(progress()).toBe(bar)
  expect(root).toHaveFocus()
})

function DrawingTools() {
  const { selectTool } = usePresentation()
  return (
    <>
      <button onClick={() => selectTool('pen')}>Use pen</button>
      <button onClick={() => selectTool('pointer')}>Use pointer</button>
    </>
  )
}

test('disabled, modal-blocked and drawing-blocked progress has no slider semantics', async () => {
  function deck(enabled: boolean) {
    return (
      <Presentation progress={enabled} controls={<DrawingTools />}>
        <Slide>
          <InfoTrigger target="detail">Open details</InfoTrigger>
          <DetailPanel id="detail">Notes</DetailPanel>
        </Slide>
        <Slide>Last</Slide>
      </Presentation>
    )
  }

  const { container, rerender } = render(deck(false))
  const root = container.firstElementChild
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  expect(screen.queryByRole('slider')).toBeNull()

  rerender(deck(true))
  const bar = await screen.findByRole('slider', { name: 'Slide progress' })
  bar.focus()
  fireEvent.click(screen.getByRole('button', { name: 'Use pen' }))
  expect(screen.queryByRole('slider', { hidden: true })).toBeNull()
  expect(root).toHaveFocus()

  fireEvent.click(screen.getByRole('button', { name: 'Use pointer' }))
  expect(progress()).toBe(bar)
  fireEvent.click(screen.getByRole('button', { name: 'Open details' }))
  expect(screen.queryByRole('slider', { hidden: true })).toBeNull()
  const close = screen.getByRole('button', { name: 'Close details' })
  expect(close).toHaveFocus()
  fireEvent.click(close)
  expect(progress()).toBe(bar)
  expect(screen.getByRole('button', { name: 'Open details' })).toHaveFocus()

  bar.focus()
  rerender(deck(false))
  expect(screen.queryByRole('slider', { hidden: true })).toBeNull()
  expect(root).toHaveFocus()
})

test('nested decks own their sliders and preserve focus across fullscreen changes', async () => {
  const { container } = render(
    <Presentation progress showToolbar={false}>
      <Slide title="Outer first">
        <Presentation progress showToolbar={false} keyboardShortcuts={false}>
          <Slide title="Inner first" />
          <Slide title="Inner second" />
        </Presentation>
      </Slide>
      <Slide title="Outer second" />
      <Slide title="Outer third" />
    </Presentation>,
  )
  const outer = container.querySelector<HTMLElement>('.ramis-root')!
  const inner = outer.querySelector<HTMLElement>('.ramis-root')!
  const innerBar = await within(inner).findByRole('slider', {
    name: 'Slide progress',
  })
  const outerBar = outer.querySelector<HTMLElement>(
    ':scope > .ramis-viewport > .progress',
  )!
  expectPosition(innerBar, 1, 2)
  expectPosition(outerBar, 1, 3)

  function setFullscreen(element: HTMLElement | null) {
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      value: element,
    })
    act(() => document.dispatchEvent(new Event('fullscreenchange')))
  }

  innerBar.focus()
  setFullscreen(inner)
  expect(inner).toHaveAttribute('data-fullscreen', 'true')
  expect(innerBar).toHaveFocus()
  fireEvent.keyDown(innerBar, { key: 'End' })
  expectPosition(innerBar, 2, 2)
  expectPosition(outerBar, 1, 3)
  setFullscreen(null)
  expect(inner).not.toHaveAttribute('data-fullscreen')
  expect(innerBar).toHaveFocus()
  fireEvent.keyDown(innerBar, { key: 'Home' })
  expectPosition(innerBar, 1, 2)
})
