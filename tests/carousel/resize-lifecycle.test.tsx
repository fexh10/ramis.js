// @vitest-environment jsdom
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { StrictMode } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { Carousel, CarouselItem, Fragment } from '../../src'
import { deck, Example } from './fixtures'
import { active, button, gallery, playing } from './helpers'
import { setupCarousel } from './setup'

const browser = setupCarousel()

class TestResizeObserver implements ResizeObserver {
  static instances: TestResizeObserver[]
  readonly targets = new Set<Element>()
  private callback: ResizeObserverCallback

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback
    TestResizeObserver.instances.push(this)
  }

  observe(target: Element) {
    this.targets.add(target)
  }

  unobserve(target: Element) {
    this.targets.delete(target)
  }

  disconnect() {
    this.targets.clear()
  }

  deliver(target: Element) {
    this.callback([{ target } as ResizeObserverEntry], this)
  }
}

beforeEach(() => {
  TestResizeObserver.instances = []
  vi.stubGlobal('ResizeObserver', TestResizeObserver)
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame'],
  })
})

function flushFrame() {
  act(() => vi.advanceTimersToNextFrame())
}

function liveObservers() {
  return TestResizeObserver.instances.filter(({ targets }) => targets.size)
}

test('activates only visible carousel observers and preserves the mounted item state across slides', async () => {
  const root = await deck(
    <Fragment>
      <Example autoplay={false} />
    </Fragment>,
    { another: true },
  )
  const first = root.querySelector<HTMLElement>('[aria-label="Gallery"]')!
  const second = root.querySelector<HTMLElement>(
    '[aria-label="Other gallery"]',
  )!
  const track = (region: Element) =>
    region.querySelector('.ramis-carousel-track')!
  const viewport = (region: Element) => track(region).parentElement!
  const observes = (region: Element) =>
    liveObservers().some(({ targets }) => targets.has(track(region)))
  const forward = () => fireEvent.keyDown(root, { key: 'ArrowRight' })
  const back = () => fireEvent.keyDown(root, { key: 'ArrowLeft' })
  const intersections = browser().intersections
  const closest = vi.spyOn(Element.prototype, 'closest')
  const inactiveChecks = () =>
    closest.mock.calls.filter(
      ([selector], index) =>
        closest.mock.contexts[index] === viewport(second) &&
        selector.startsWith('.ramis-canvas > section[data-ramis-slide]'),
    )

  expect(observes(first)).toBe(false)
  expect(observes(second)).toBe(false)
  expect(intersections.size).toBe(0)
  forward()
  expect(observes(first)).toBe(true)
  expect(observes(second)).toBe(false)
  expect(intersections.has(viewport(second))).toBe(false)
  expect(inactiveChecks()).toHaveLength(0)

  const firstGallery = within(first)
  const counter = button('Count 0', firstGallery)
  fireEvent.click(counter)
  fireEvent.click(button('Next item', firstGallery))
  forward()
  expect(observes(first)).toBe(false)
  expect(observes(second)).toBe(true)
  expect(intersections.has(viewport(first))).toBe(false)
  expect(intersections.has(viewport(second))).toBe(true)
  fireEvent.click(playing(true, within(second)))
  back()
  expect(observes(second)).toBe(false)
  expect(observes(first)).toBe(true)
  expect(active(2, firstGallery)).toBeInTheDocument()
  fireEvent.click(button('Previous item', firstGallery))
  expect(button('Count 1', firstGallery)).toBe(counter)

  forward()
  expect(observes(second)).toBe(true)
  expect(playing(false, within(second))).toBeInTheDocument()
  back()
  back()
  expect(observes(first)).toBe(false)
  expect(observes(second)).toBe(false)
  expect(intersections.size).toBe(0)
})

test('repeated StrictMode unmounts release resize targets without affecting a concurrent Carousel', () => {
  const survivor = render(<Example aria-label="Survivor" autoplay={false} />)
  flushFrame()
  const survivorTargets = survivor.container.querySelectorAll(
    '.ramis-carousel-viewport > div, .ramis-carousel-slide',
  )
  const [observer] = liveObservers()
  expect(observer.targets).toEqual(new Set(survivorTargets))

  for (let cycle = 0; cycle < 3; cycle++) {
    const temporary = render(
      <StrictMode>
        <Example autoplay={false} />
      </StrictMode>,
    )
    temporary.unmount()
    flushFrame()
    expect(liveObservers()).toHaveLength(1)
    expect(liveObservers()[0]).toBe(observer)
  }

  fireEvent.click(button('Next item', gallery('Survivor')))
  expect(active(2, gallery('Survivor'))).toBeInTheDocument()
  survivor.unmount()
  flushFrame()
  expect(liveObservers()).toEqual([])
})

test('changing slide children replaces the observer targets', async () => {
  const carousel = (items: string[]) => (
    <Carousel autoplay={false}>
      {items.map((item) => (
        <CarouselItem key={item}>{item}</CarouselItem>
      ))}
    </Carousel>
  )
  const { container, rerender } = render(carousel(['One', 'Two', 'Three']))
  const [initial] = liveObservers()
  const track = container.querySelector('.ramis-carousel-track')!
  const removed = track.children[1]
  rerender(carousel(['One', 'Three', 'Four']))
  await waitFor(() => expect(initial.targets.size).toBe(0))
  flushFrame()
  expect(liveObservers()).toHaveLength(1)
  const [current] = liveObservers()
  expect(current.targets).toEqual(new Set([track, ...track.children]))
  expect(current.targets.has(removed)).toBe(false)
})

test('moving an expanded Carousel keeps observation on the live nodes', async () => {
  const root = await deck(<Example expandable autoplay={false} />)
  const track = root.querySelector<HTMLElement>('.ramis-carousel-track')!
  const observers = () =>
    liveObservers().filter(({ targets }) => targets.has(track))
  const [inline] = observers()
  fireEvent.click(button('Next item'))
  fireEvent.click(button('Expand carousel'))
  flushFrame()
  expect(screen.getByRole('dialog')).toContainElement(track)
  expect(inline.targets.size).toBe(0)
  expect(observers()).toHaveLength(1)
  const [expanded] = observers()
  expect(expanded.targets).toEqual(new Set([track, ...track.children]))
  expect(active(2)).toBeInTheDocument()

  fireEvent.click(screen.getByLabelText('Close expanded carousel'))
  flushFrame()
  expect(expanded.targets.size).toBe(0)
  expect(observers()).toHaveLength(1)
  expect(observers()[0].targets).toEqual(new Set([track, ...track.children]))
  expect(active(2)).toBeInTheDocument()
})

test('reinitialization retires old resize targets and ignores late notifications', () => {
  const { container, rerender, unmount } = render(
    <Example autoplay={false} draggable />,
  )
  flushFrame()
  const track = container.querySelector<HTMLElement>(
    '.ramis-carousel-viewport > div',
  )!
  const slide = track.querySelector<HTMLElement>('.ramis-carousel-slide')!
  const [initial] = liveObservers()
  fireEvent.click(button('Next item'))
  expect(active(2)).toBeInTheDocument()

  rerender(<Example autoplay={false} draggable={false} />)
  rerender(<Example autoplay={false} draggable />)
  flushFrame()
  expect(initial.targets.size).toBe(0)
  expect(liveObservers()).toHaveLength(1)
  const [current] = liveObservers()
  expect(current.targets).toEqual(new Set([track, ...track.children]))
  const count = TestResizeObserver.instances.length
  act(() => current.deliver(track))
  expect(TestResizeObserver.instances).toHaveLength(count)

  vi.spyOn(slide, 'offsetWidth', 'get').mockReturnValue(320)
  act(() => initial.deliver(slide))
  expect(liveObservers()).toEqual([current])
  act(() => current.deliver(slide))
  flushFrame()
  expect(current.targets.size).toBe(0)
  expect(liveObservers()).toHaveLength(1)
  expect(TestResizeObserver.instances).toHaveLength(count + 1)
  expect(active(2)).toBeInTheDocument()

  const [resized] = liveObservers()
  unmount()
  vi.spyOn(track, 'offsetWidth', 'get').mockReturnValue(320)
  act(() => resized.deliver(track))
  flushFrame()
  expect(TestResizeObserver.instances).toHaveLength(count + 1)
  expect(liveObservers()).toEqual([])
})
