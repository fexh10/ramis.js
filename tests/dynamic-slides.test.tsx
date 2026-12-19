// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, test } from 'vitest'
import {
  DetailPanel,
  Fragment,
  InfoTrigger,
  Presentation,
  Slide,
  SlideGroup,
  usePresentation,
} from '../src'

afterEach(cleanup)

function DeckState() {
  const { currentIndex, currentSlide, slides } = usePresentation()
  return (
    <output hidden data-deck-state>
      {currentIndex + 1} · {currentSlide?.title ?? 'empty'} ·{' '}
      {slides.map(({ title }) => title).join(',')}
    </output>
  )
}

function ExampleSlide({ name }: { name: string }) {
  const [count, setCount] = useState(0)
  return (
    <Slide
      id={name}
      title={name}
      accentColor={name === 'New' ? 'crimson' : undefined}
    >
      <button onClick={() => setCount(count + 1)}>
        {name} count {count}
      </button>
    </Slide>
  )
}

function Deck({
  names,
  initialSlide = 0,
}: {
  names: string[]
  initialSlide?: number
}) {
  return (
    <Presentation
      tools={{ enabled: false }}
      initialSlide={initialSlide}
      slideNumber="c/t"
      progress
    >
      <DeckState />
      {names.map((name) => (
        <ExampleSlide key={name} name={name} />
      ))}
    </Presentation>
  )
}

async function ready(container: HTMLElement) {
  const root = container.querySelector<HTMLElement>('.ramis-root')!
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  return root
}

const active = (root: HTMLElement) =>
  root.querySelector('.ramis-canvas > section.present')
const number = (root: HTMLElement) => root.querySelector('.slide-number')
const progress = (root: HTMLElement) => root.querySelector('.progress > span')
const state = (root: HTMLElement) => root.querySelector('[data-deck-state]')

test('selects a same-index keyed replacement without recreating the Reveal deck', async () => {
  const { container, rerender } = render(
    <Deck names={['A', 'B', 'C']} initialSlide={1} />,
  )
  const root = await ready(container)
  const oldSlide = active(root)
  const indicator = number(root)
  expect(oldSlide).toHaveAttribute('id', 'B')

  rerender(<Deck names={['A', 'New', 'C']} initialSlide={1} />)
  await waitFor(() => expect(active(root)).toHaveAttribute('id', 'New'))
  expect(oldSlide).not.toBeInTheDocument()
  expect(active(root)).not.toHaveAttribute('inert')
  expect(number(root)).toBe(indicator)
  expect(indicator).toHaveTextContent('2 / 3')
  expect(state(root)).toHaveTextContent('2 · New · A,New,C')
  expect(root.querySelector('.progress')).toHaveStyle({
    '--ramis-active-slide-accent': 'crimson',
  })
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  expect(active(root)).toHaveAttribute('id', 'C')
})

test('retains the active slide and React state across append, insert and reorder, then clamps after removal', async () => {
  const { container, rerender } = render(<Deck names={['A', 'B', 'C']} />)
  const root = await ready(container)
  const ui = within(root)
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  const slide = active(root)
  const count = ui.getByRole('button', { name: 'B count 0' })
  fireEvent.click(count)
  const fill = progress(root)

  rerender(<Deck names={['A', 'B', 'C', 'D']} />)
  await waitFor(() => expect(number(root)).toHaveTextContent('2 / 4'))
  expect(active(root)).toBe(slide)
  expect(progress(root)).toBe(fill)
  expect(fill).toHaveStyle({ transform: `scaleX(${1 / 3})` })

  rerender(<Deck names={['X', 'A', 'B', 'C', 'D']} />)
  await waitFor(() => expect(number(root)).toHaveTextContent('3 / 5'))
  expect(active(root)).toBe(slide)

  rerender(<Deck names={['D', 'X', 'A', 'C', 'B']} />)
  await waitFor(() => expect(number(root)).toHaveTextContent('5 / 5'))
  expect(active(root)).toBe(slide)
  expect(ui.getByRole('button', { name: 'B count 1' })).toBe(count)
  expect(ui.getByRole('button', { name: 'Next slide' })).toBeDisabled()

  rerender(<Deck names={['D', 'X', 'A', 'C']} />)
  await waitFor(() => expect(active(root)).toHaveAttribute('id', 'C'))
  expect(number(root)).toHaveTextContent('4 / 4')
  expect(state(root)).toHaveTextContent('4 · C · D,X,A,C')
})

test('uses mounted slides from custom components and nested groups without consuming semantic sections', async () => {
  const { container } = render(
    <Presentation tools={{ enabled: false }} slideNumber="c/t" progress>
      <DeckState />
      <section aria-label="Unowned" />
      <SlideGroup accentColor="teal">
        <>
          <ExampleSlide name="First" />
          <SlideGroup background={{ color: 'beige' }}>
            <Slide title="Semantic content">
              <section aria-label="Overview">Overview</section>
              <Fragment as="section">Semantic fragment</Fragment>
            </Slide>
          </SlideGroup>
        </>
      </SlideGroup>
      <ExampleSlide name="Last" />
    </Presentation>,
  )
  const root = await ready(container)
  const ui = within(root)
  expect(state(root)).toHaveTextContent(
    '1 · First · First,Semantic content,Last',
  )
  fireEvent.click(ui.getByRole('button', { name: 'Go to slide' }))
  expect(ui.getAllByRole('menuitemradio')).toHaveLength(3)
  fireEvent.click(ui.getByRole('menuitemradio', { name: /Semantic content/ }))

  const section = ui.getByRole('region', { name: 'Semantic content' })
  expect(active(root)).toBe(section)
  expect(section).not.toHaveClass('stack')
  expect(section.querySelectorAll('section')).toHaveLength(2)
  expect(ui.getByRole('region', { name: 'Overview' })).not.toHaveAttribute(
    'inert',
  )
  expect(number(root)).toHaveTextContent('2 / 3')
  expect(root.querySelectorAll('.slide-background')).toHaveLength(3)
  expect(root.querySelector('.slide-background.present')).toHaveStyle({
    backgroundColor: 'rgb(245, 245, 220)',
  })
  expect(root.querySelector('.progress')).toHaveStyle({
    '--ramis-active-slide-accent': 'teal',
  })
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  expect(within(section).getByText('Semantic fragment')).toHaveClass(
    'current-fragment',
  )
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  expect(active(root)).toHaveAttribute('id', 'Last')
  expect(ui.getByRole('button', { name: 'Next slide' })).toBeDisabled()
})

function DynamicFragments() {
  const [steps, setSteps] = useState<string[]>([])
  return (
    <Slide title="Dynamic fragments">
      <button
        onClick={() =>
          setSteps((steps) => [...steps, `Step ${steps.length + 1}`])
        }
      >
        Add a step
      </button>
      <button onClick={() => setSteps((steps) => steps.slice(0, -1))}>
        Remove a step
      </button>
      {steps.map((step) => (
        <Fragment key={step}>{step}</Fragment>
      ))}
    </Slide>
  )
}

test('reconciles added and removed fragments on the final slide without advancing surviving steps', async () => {
  const { container } = render(
    <Presentation tools={{ enabled: false }}>
      <DynamicFragments />
    </Presentation>,
  )
  const root = await ready(container)
  const ui = within(root)
  const next = ui.getByRole('button', { name: 'Next slide' })
  const previous = ui.getByRole('button', { name: 'Previous slide' })
  const add = ui.getByRole('button', { name: 'Add a step' })
  const remove = ui.getByRole('button', { name: 'Remove a step' })
  expect(next).toBeDisabled()
  fireEvent.click(add)
  await waitFor(() => expect(next).toBeEnabled())
  fireEvent.click(next)
  expect(ui.getByText('Step 1')).toHaveClass('visible', 'current-fragment')
  fireEvent.click(add)
  await waitFor(() => expect(next).toBeEnabled())
  expect(ui.getByText('Step 1')).toHaveClass('current-fragment')
  expect(ui.getByText('Step 2')).not.toHaveClass('visible')
  fireEvent.click(next)
  expect(ui.getByText('Step 2')).toHaveClass('current-fragment')
  fireEvent.click(remove)
  await waitFor(() =>
    expect(ui.getByText('Step 1')).toHaveClass('current-fragment'),
  )
  expect(next).toBeDisabled()
  expect(previous).toBeEnabled()
  fireEvent.click(remove)
  await waitFor(() => expect(previous).toBeDisabled())
  expect(active(root)).not.toHaveAttribute('data-fragment')
})

test('preserves a revealed fragment through reordering and refreshes progress when it is removed', async () => {
  function Steps({ order, show }: { order: string[]; show: boolean }) {
    return (
      <Presentation tools={{ enabled: false }} slideNumber="c/t" progress>
        {order.map((name) => (
          <Slide key={name} title={name}>
            {name === 'A' && show && (
              <Fragment index={8}>Revealed step</Fragment>
            )}
          </Slide>
        ))}
      </Presentation>
    )
  }
  const { container, rerender } = render(<Steps order={['A', 'B', 'C']} show />)
  const root = await ready(container)
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  const revealed = within(root).getByText('Revealed step')
  expect(revealed).toHaveClass('current-fragment')
  expect(progress(root)).toHaveStyle({ transform: 'scaleX(0.45)' })

  rerender(<Steps order={['B', 'A', 'C']} show />)
  await waitFor(() => expect(number(root)).toHaveTextContent('2 / 3'))
  expect(revealed).toHaveClass('current-fragment')
  expect(progress(root)).toHaveStyle({ transform: 'scaleX(0.95)' })

  rerender(<Steps order={['B', 'A', 'C']} show={false} />)
  await waitFor(() =>
    expect(progress(root)).toHaveStyle({ transform: 'scaleX(0.5)' }),
  )
  expect(active(root)).not.toHaveAttribute('data-fragment')
})

test('supports an initially empty deck and reuses the engine after clearing and repopulating it', async () => {
  const { container, rerender } = render(<Deck names={[]} initialSlide={1} />)
  const root = await ready(container)
  const ui = within(root)
  const indicator = number(root)
  expect(root).toHaveAttribute('data-ramis-empty')
  expect(indicator).toBeEmptyDOMElement()
  expect(ui.getByRole('button', { name: 'Next slide' })).toBeDisabled()
  expect(ui.getByRole('button', { name: 'Go to slide' })).toBeDisabled()
  expect(active(root)).toBeNull()

  rerender(<Deck names={['A', 'B', 'C']} initialSlide={1} />)
  await waitFor(() => expect(active(root)).toHaveAttribute('id', 'B'))
  expect(number(root)).toHaveTextContent('2 / 3')
  rerender(<Deck names={[]} initialSlide={1} />)
  await waitFor(() => expect(root).toHaveAttribute('data-ramis-empty'))
  expect(state(root)).toHaveTextContent('1 · empty ·')
  expect(root.querySelectorAll('.slide-background')).toHaveLength(0)
  expect(ui.getByRole('button', { name: 'Previous slide' })).toBeDisabled()

  rerender(<Deck names={['D', 'E']} initialSlide={1} />)
  await waitFor(() => expect(active(root)).toHaveAttribute('id', 'D'))
  expect(number(root)).toBe(indicator)
  expect(indicator).toHaveTextContent('1 / 2')
})

test('keeps an overlay open when its mounted slide moves', async () => {
  function OverlayDeck({ insert }: { insert: boolean }) {
    return (
      <Presentation tools={{ enabled: false }} slideNumber="c/t">
        {insert && <Slide key="before" title="Inserted" />}
        <Slide key="owner" title="Panel owner">
          <InfoTrigger target="details">Show details</InfoTrigger>
          <DetailPanel id="details" title="Details">
            <input aria-label="Notes" />
          </DetailPanel>
        </Slide>
      </Presentation>
    )
  }
  const { container, rerender } = render(<OverlayDeck insert={false} />)
  const root = await ready(container)
  const ui = within(root)
  fireEvent.click(ui.getByRole('button', { name: 'Show details' }))
  const input = ui.getByRole('textbox', { name: 'Notes' })
  fireEvent.change(input, { target: { value: 'Draft' } })

  rerender(<OverlayDeck insert />)
  await waitFor(() => expect(number(root)).toHaveTextContent('2 / 2'))
  expect(ui.getByRole('textbox', { name: 'Notes' })).toBe(input)
  expect(input).toHaveValue('Draft')
})
