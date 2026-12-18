// @vitest-environment jsdom
import { createEvent, fireEvent, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Carousel, CarouselItem } from '../../src'
import { Example } from './fixtures'
import { active, button, gallery, playing } from './helpers'
import { setupCarousel } from './setup'

setupCarousel()

test.each([
  ['overlay', true, false, true, true],
  ['classic', true, true, false, false],
  ['minimal', false, true, false, false],
] as const)(
  'uses the %s defaults',
  (variant, arrows, dots, counter, expandable) => {
    render(<Example variant={variant} />)
    const scope = gallery()
    expect(
      scope.queryAllByRole('button', { name: /^(Previous|Next) item$/ }),
    ).toHaveLength(arrows ? 2 : 0)
    expect(scope.queryAllByRole('button', { name: /Go to item/ })).toHaveLength(
      dots ? 3 : 0,
    )
    expect(scope.queryAllByText('1 / 3')).toHaveLength(counter ? 1 : 0)
    expect(
      scope.queryAllByRole('button', { name: 'Expand carousel' }),
    ).toHaveLength(expandable ? 1 : 0)
    expect(scope.getByText('Pipeline')).toBeInTheDocument()
    expect(button('Pause autoplay')).toBeEnabled()
    playing(true)
  },
)

test('applies explicit overrides, renders arbitrary item content and synchronizes controls', () => {
  render(
    <Example
      variant="overlay"
      dots
      loop={false}
      playbackControls={false}
      expandable={false}
      className="custom-carousel"
      style={{ width: 420 }}
    />,
  )
  expect(screen.getByRole('region')).toHaveClass('custom-carousel')
  expect(screen.getByRole('region')).toHaveStyle({ width: '420px' })
  expect(button('Count 0').parentElement).toHaveClass('custom-item')
  expect(button('Count 0').parentElement).toHaveStyle({
    color: 'rgb(255, 0, 0)',
  })
  expect(
    gallery().queryByRole('button', { name: /autoplay|expand/i }),
  ).toBeNull()
  expect(button('Previous item')).toBeDisabled()
  fireEvent.click(button('Count 0'))
  fireEvent.click(button('Next item'))
  expect(button('Go to item 2 of 3')).toHaveAttribute('aria-current', 'true')
  expect(gallery().getByText('Execution')).toBeInTheDocument()
  expect(gallery().getByText('2 / 3')).toBeInTheDocument()
  expect(active(2)).toContainElement(gallery().getByRole('slider'))
  expect(
    screen.getByText('Count 1').closest('.ramis-carousel-slide'),
  ).toHaveAttribute('inert')
  fireEvent.click(button('Go to item 3 of 3'))
  expect(button('Next item')).toBeDisabled()
  expect(active(3)).toContainElement(
    gallery().getByRole('img', { name: 'Delivery console' }),
  )
  fireEvent.click(button('Previous item'))
  fireEvent.click(button('Previous item'))
  expect(button('Count 1')).toBeVisible()
})

test('hides empty carousels and shows single items without navigation or playback', () => {
  const { rerender } = render(<Carousel />)
  expect(screen.queryByRole('region')).toBeNull()
  rerender(
    <Carousel counter>
      <CarouselItem caption="One">Content</CarouselItem>
    </Carousel>,
  )
  expect(screen.getByText('Content')).toBeInTheDocument()
  expect(screen.getByText('One')).toBeInTheDocument()
  expect(screen.getByText('1 / 1')).toBeInTheDocument()
  expect(screen.queryByRole('button')).toBeNull()
})

test('allows arrows in minimal mode and can disable dragging without disabling navigation', () => {
  const { container } = render(
    <Example variant="minimal" arrows draggable={false} />,
  )
  const viewport = container.querySelector('.ramis-carousel-viewport')!
  expect(viewport).not.toHaveAttribute('data-draggable')
  fireEvent.mouseDown(viewport, { button: 0, buttons: 1 })
  playing(true)
  fireEvent.click(button('Next item'))
  expect(active(2)).toBeInTheDocument()
})

test.each(['mouse', 'touch'])(
  'lets Embla select items using %s gestures',
  (input) => {
    const { container } = render(<Example autoplay={false} />)
    const viewport = container.querySelector('.ramis-carousel-viewport')!
    const start = { clientX: 260, clientY: 40 }
    const end = { clientX: 35, clientY: 42 }
    const events =
      input === 'mouse'
        ? ([
            [
              viewport,
              createEvent.mouseDown(viewport, { ...start, buttons: 1 }),
            ],
            [document, createEvent.mouseMove(document, { ...end, buttons: 1 })],
            [document, createEvent.mouseUp(document, end)],
          ] as const)
        : ([
            [viewport, createEvent.touchStart(viewport, { touches: [start] })],
            [viewport, createEvent.touchMove(viewport, { touches: [end] })],
            [
              viewport,
              createEvent.touchEnd(viewport, {
                touches: [],
                changedTouches: [end],
              }),
            ],
          ] as const)
    events.forEach(([target, event], index) => {
      Object.defineProperty(event, 'timeStamp', { value: 100 + index * 30 })
      fireEvent(target, event)
    })
    expect(active(2)).toBeInTheDocument()
  },
)
