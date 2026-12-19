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
import { Fragment, Presentation, Slide } from '../src'
import type { PresentationProps } from '../src'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

async function ready(container: HTMLElement) {
  const root = container.querySelector<HTMLElement>('.ramis-root')!
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  return root
}

test('maps optional motion props to native markup and preserves semantic fragment content', () => {
  const { getByText, container } = render(
    <>
      <Slide
        autoAnimate
        autoAnimateDuration={0}
        autoAnimateEasing="linear"
        autoAnimateId="flow"
        autoAnimateRestart
        transition="zoom"
        transitionSpeed="slow"
      >
        <ul>
          <Fragment
            as="li"
            index={0}
            effect="fade-in"
            className="example"
            style={{ color: 'red' }}
          >
            <strong>Client</strong>
          </Fragment>
        </ul>
        <Fragment>Server</Fragment>
      </Slide>
      <Slide autoAnimate={false} autoAnimateRestart={false} />
    </>,
  )
  const [slide, plain] = container.querySelectorAll('section')
  expect(slide).toHaveAttribute('data-auto-animate', '')
  expect(slide).toHaveAttribute('data-auto-animate-duration', '0')
  expect(slide).toHaveAttribute('data-auto-animate-easing', 'linear')
  expect(slide).toHaveAttribute('data-auto-animate-id', 'flow')
  expect(slide).toHaveAttribute('data-auto-animate-restart', '')
  expect(slide).toHaveAttribute('data-transition', 'zoom')
  expect(slide).toHaveAttribute('data-transition-speed', 'slow')
  expect(plain.getAttributeNames()).toEqual(['data-ramis-slide'])
  const item = getByText('Client').closest('li')
  expect(item).toHaveClass('fragment', 'fade-in', 'example')
  expect(item).toHaveAttribute('data-fragment-index', '0')
  expect(item).toHaveStyle({ color: 'rgb(255, 0, 0)' })
  expect(getByText('Server')).toHaveClass('fragment', { exact: true })
  expect(getByText('Server')).not.toHaveAttribute('data-fragment-index')
})

function FragmentDeck(props: Partial<PresentationProps>) {
  return (
    <Presentation
      tools={{ enabled: false }}
      slideNumber="c/t"
      progress
      {...props}
    >
      <Slide title="First">
        <Fragment index={0}>Client</Fragment>
        <Fragment index={0} effect="fade-up">
          API
        </Fragment>
        <p className="fragment strike">Manually authored fragment</p>
        <Fragment>Database</Fragment>
      </Slide>
      <Slide title="Last">
        <Fragment>Complete</Fragment>
      </Slide>
    </Presentation>
  )
}

test('steps in both directions with keyboard and toolbar and keeps direct jumps and slide numbering', async () => {
  const { container } = render(<FragmentDeck />)
  const root = await ready(container)
  const ui = within(root)
  const button = (name: string) => ui.getByRole('button', { name })
  const counter = button('Edit slide number, current slide 1')
  const previous = button('Previous slide')
  const next = button('Next slide')
  const number = root.querySelector('.slide-number')
  const progress = root.querySelector<HTMLElement>('.progress > span')!
  const client = ui.getByText('Client')
  const api = ui.getByText('API')
  const native = ui.getByText('Manually authored fragment')
  const database = ui.getByText('Database')
  const complete = ui.getByText('Complete')

  expect(previous).toBeDisabled()
  expect(next).toBeEnabled()
  expect(client).not.toHaveClass('visible')
  expect(progress.style.transform).toBe('scaleX(0)')
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  expect(client).toHaveClass('visible', 'current-fragment')
  expect(api).toHaveClass('visible', 'current-fragment')
  expect(native).not.toHaveClass('visible')
  expect(previous).toBeEnabled()
  expect(progress.style.transform).toBe('scaleX(0.45)')
  fireEvent.click(next)
  expect(native).toHaveClass('visible', 'current-fragment')
  expect(button('Edit slide number, current slide 1')).toBe(counter)
  expect(number).toHaveTextContent('1 / 2')
  fireEvent.click(previous)
  expect(native).not.toHaveClass('visible')
  expect(client).toHaveClass('current-fragment')
  fireEvent.keyDown(root, { key: 'ArrowLeft' })
  expect(client).not.toHaveClass('visible')
  expect(previous).toBeDisabled()

  fireEvent.click(counter)
  const input = ui.getByRole('textbox', { name: 'Slide number' })
  fireEvent.change(input, { target: { value: '2' } })
  fireEvent.keyDown(input, { key: 'Enter' })
  const lastCounter = button('Edit slide number, current slide 2')
  expect(number).toHaveTextContent('2 / 2')
  expect(complete).not.toHaveClass('visible')
  expect(next).toBeEnabled()
  fireEvent.click(next)
  expect(complete).toHaveClass('visible')
  expect(next).toBeDisabled()
  expect(button('Edit slide number, current slide 2')).toBe(lastCounter)
  fireEvent.keyDown(root, { key: 'ArrowLeft' })
  expect(complete).not.toHaveClass('visible')
  expect(next).toBeEnabled()
  fireEvent.click(previous)
  expect(database).toHaveClass('visible', 'current-fragment')
  expect(number).toHaveTextContent('1 / 2')

  fireEvent.click(button('Go to slide'))
  fireEvent.click(ui.getByRole('menuitemradio', { name: /Last/ }))
  expect(number).toHaveTextContent('2 / 2')
})

test('reconfigures the deck transition and speed without changing the slide or fragment', async () => {
  const { container, rerender } = render(<FragmentDeck />)
  const root = await ready(container)
  const ui = within(root)
  const viewport = root.querySelector('.ramis-viewport')!
  expect(viewport).toHaveClass('none')
  expect(viewport).toHaveAttribute('data-transition-speed', 'default')
  fireEvent.keyDown(root, { key: 'End' })
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  const slide = viewport.querySelector('section.present')
  const counter = ui.getByRole('button', {
    name: 'Edit slide number, current slide 2',
  })
  const readyMarker = viewport.querySelector('.progress')

  rerender(<FragmentDeck transition="concave" transitionSpeed="fast" />)
  expect(viewport).toHaveClass('concave')
  expect(viewport).not.toHaveClass('none')
  expect(viewport).toHaveAttribute('data-transition-speed', 'fast')
  expect(viewport.querySelector('section.present')).toBe(slide)
  expect(viewport.querySelector('.progress')).toBe(readyMarker)
  expect(ui.getByText('Complete')).toHaveClass('visible')
  expect(
    ui.getByRole('button', { name: 'Edit slide number, current slide 2' }),
  ).toBe(counter)
})

test('lets Reveal match data-id elements with transitions disabled and responds to reduced motion', async () => {
  const media = Object.assign(new EventTarget(), { matches: false })
  vi.spyOn(window, 'matchMedia').mockReturnValue(
    media as unknown as MediaQueryList,
  )
  const { container, unmount } = render(
    <Presentation tools={{ enabled: false }}>
      <Slide id="from" autoAnimate autoAnimateId="flow">
        <div data-id="client">Client before</div>
      </Slide>
      <Slide id="to" autoAnimate autoAnimateId="flow">
        <div data-id="client" style={{ color: 'red' }}>
          Client after
        </div>
      </Slide>
    </Presentation>,
  )
  const root = await ready(container)
  const viewport = root.querySelector('.ramis-viewport')!
  const to = root.querySelector('#to')!
  let sheet: HTMLStyleElement | undefined
  const animate = vi.fn((event: Event & { sheet?: HTMLStyleElement }) => {
    sheet = event.sheet
  })
  viewport.addEventListener('autoanimate', animate)
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  expect(viewport).toHaveClass('none')
  expect(animate).toHaveBeenCalledOnce()
  expect(to.querySelector('[data-id="client"]')).toHaveAttribute(
    'data-auto-animate-target',
  )
  await waitFor(() =>
    expect(to).toHaveAttribute('data-auto-animate', 'running'),
  )
  expect(sheet?.isConnected).toBe(true)

  act(() => {
    media.matches = true
    media.dispatchEvent(new Event('change'))
  })
  expect(sheet?.isConnected).toBe(false)
  expect(to).toHaveClass('present')
  fireEvent.keyDown(root, { key: 'ArrowLeft' })
  expect(animate).toHaveBeenCalledOnce()

  act(() => {
    media.matches = false
    media.dispatchEvent(new Event('change'))
  })
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  expect(animate).toHaveBeenCalledTimes(2)
  expect(sheet?.isConnected).toBe(true)
  unmount()
  expect(sheet?.isConnected).toBe(false)
})

test('scopes native Auto-Animate styles to each deck and honors a sequence restart', async () => {
  function Deck({ duration }: { duration: number }) {
    return (
      <Presentation tools={{ enabled: false }}>
        <Slide autoAnimate autoAnimateId="flow">
          <div data-id="client">Client</div>
        </Slide>
        <Slide autoAnimate autoAnimateId="flow" autoAnimateDuration={duration}>
          <div data-id="client" style={{ color: 'red' }}>
            Client
          </div>
          <div>Unmatched</div>
        </Slide>
        <Slide autoAnimate autoAnimateId="flow" autoAnimateRestart>
          <div data-id="client">Client</div>
        </Slide>
      </Presentation>
    )
  }
  const { container } = render(
    <>
      <Deck duration={0.4} />
      <Deck duration={1.2} />
    </>,
  )
  const decks = container.querySelectorAll<HTMLElement>('.ramis-root')
  await waitFor(() => {
    for (const deck of decks) expect(deck).toHaveAttribute('aria-busy', 'false')
  })
  const selectors: string[] = []
  for (const deck of decks) {
    const viewport = deck.querySelector('.ramis-viewport')!
    const animate = vi.fn((event: Event & { sheet?: HTMLStyleElement }) => {
      const rules = Array.from(event.sheet?.sheet?.cssRules ?? [])
      const unmatched = rules.find(
        (rule): rule is CSSStyleRule =>
          rule instanceof CSSStyleRule &&
          rule.selectorText.includes('="unmatched"'),
      )
      expect(unmatched?.selectorText).toContain(
        ':where([data-ramis-deck="' +
          viewport.getAttribute('data-ramis-deck') +
          '"])',
      )
      selectors.push(unmatched!.selectorText)
    })
    viewport.addEventListener('autoanimate', animate)
    fireEvent.keyDown(deck, { key: 'ArrowRight' })
    fireEvent.keyDown(deck, { key: 'ArrowRight' })
    fireEvent.keyDown(deck, { key: 'ArrowLeft' })
    expect(animate).toHaveBeenCalledOnce()
  }
  expect(new Set(selectors).size).toBe(2)
})
