// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { StrictMode, useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  Carousel,
  CarouselItem,
  DetailPanel,
  Fragment,
  InfoTrigger,
  Presentation,
  Slide,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../src'
import type { CarouselProps } from '../src'

const intersections = new Map<Element, IntersectionObserverCallback>()
const disconnect = vi.fn()
let reducedMotion = false

function intersect(node: Element, visible: boolean) {
  intersections.get(node)?.(
    [
      {
        target: node,
        isIntersecting: visible,
        intersectionRect: new DOMRect(0, 0, visible ? 300 : 0, 100),
      } as IntersectionObserverEntry,
    ],
    {} as IntersectionObserver,
  )
}

beforeEach(() => {
  // Embla runs normally. Supply the layout metrics and observations jsdom lacks.
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private nodes = new Set<Element>()
      private callback: IntersectionObserverCallback
      constructor(callback: IntersectionObserverCallback) {
        this.callback = callback
      }
      observe(node: Element) {
        this.nodes.add(node)
        intersections.set(node, this.callback)
        if (node.matches('.ramis-carousel-viewport')) intersect(node, true)
      }
      disconnect() {
        disconnect()
        this.nodes.forEach((node) => intersections.delete(node))
      }
    },
  )
  vi.stubGlobal('matchMedia', (media: string) => ({
    ...new EventTarget(),
    matches: media.includes('reduce') && reducedMotion,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    media,
  }))
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(300)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100)
  vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(
    function (this: HTMLElement) {
      return this.parentElement
    },
  )
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(
    function (this: HTMLElement) {
      return this.matches('.ramis-carousel-slide')
        ? Array.from(this.parentElement!.children).indexOf(this) * 300
        : 0
    },
  )
})

afterEach(() => {
  cleanup()
  intersections.clear()
  disconnect.mockClear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  Reflect.deleteProperty(document, 'fullscreenElement')
  reducedMotion = false
})

function Counter() {
  const [count, setCount] = useState(0)
  return <button onClick={() => setCount(count + 1)}>Count {count}</button>
}

function Example(props: CarouselProps) {
  return (
    <Carousel aria-label="Gallery" {...props}>
      <CarouselItem
        caption="Pipeline"
        className="custom-item"
        style={{ color: 'red' }}
      >
        <Counter />
      </CarouselItem>
      <>
        <CarouselItem caption={<strong>Execution</strong>}>
          <label>
            Position <input type="range" defaultValue={50} />
          </label>
        </CarouselItem>
        <CarouselItem caption="Delivery">
          <img src="/console.png" alt="Delivery console" />
        </CarouselItem>
      </>
    </Carousel>
  )
}

function gallery(name = 'Gallery') {
  return within(screen.getByRole('region', { name }))
}

function button(name: string, scope = gallery()) {
  return scope.getByRole('button', { name })
}

function active(index: number, scope = gallery()) {
  return scope.getByRole('group', { name: `${index} of 3` })
}

function playing(value: boolean, scope = gallery(), hidden = false) {
  const control = scope.getByRole('button', {
    name: value ? 'Pause autoplay' : 'Play autoplay',
    hidden,
  })
  expect(control).toHaveAccessibleDescription(
    value ? 'Autoplay playing' : /^Autoplay paused/,
  )
  expect(control.querySelector('svg')).toHaveClass(
    value ? 'lucide-pause' : 'lucide-play',
  )
  return control
}

const tick = (milliseconds: number) =>
  act(() => vi.advanceTimersByTime(milliseconds))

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

test.each([undefined, 0, -42, NaN, Infinity, 2_147_483_648])(
  'uses a five second interval for %s',
  (interval) => {
    vi.useFakeTimers()
    render(<Example interval={interval} />)
    tick(4999)
    expect(active(1)).toBeInTheDocument()
    tick(1)
    expect(active(2)).toBeInTheDocument()
  },
)

test('uses the configured interval, restarts it on navigation, and wraps via Embla', () => {
  vi.useFakeTimers()
  render(<Example interval={100} />)
  tick(90)
  fireEvent.click(button('Previous item'))
  expect(active(3)).toBeInTheDocument()
  tick(99)
  expect(active(3)).toBeInTheDocument()
  tick(1)
  expect(active(1)).toBeInTheDocument()
})

test('stops non-looping autoplay at the end and can be explicitly restarted', () => {
  vi.useFakeTimers()
  render(<Example interval={100} loop={false} />)
  tick(300)
  expect(active(3)).toBeInTheDocument()
  playing(false)
  fireEvent.click(button('Play autoplay'))
  expect(active(1)).toBeInTheDocument()
  playing(true)
})

function pointerOver(target: Element, relatedTarget?: Element) {
  const event = new MouseEvent('pointerover', { bubbles: true, relatedTarget })
  Object.defineProperty(event, 'pointerType', { value: 'mouse' })
  fireEvent(target, event)
}

function pointerOut(target: Element) {
  const event = new MouseEvent('pointerout', { bubbles: true })
  Object.defineProperty(event, 'pointerType', { value: 'mouse' })
  fireEvent(target, event)
}

test('suspends on hover, focus, drag and visibility without overriding a manual pause', () => {
  vi.useFakeTimers()
  const { container } = render(
    <>
      <Example interval={100} />
      <button>Outside</button>
    </>,
  )
  const region = screen.getByRole('region')
  const viewport = container.querySelector('.ramis-carousel-viewport')!
  pointerOver(region)
  playing(false)
  tick(200)
  expect(active(1)).toBeInTheDocument()
  pointerOut(region)
  playing(true)
  act(() => button('Next item').focus())
  playing(false)
  act(() => screen.getByText('Outside').focus())
  playing(true)
  fireEvent.mouseDown(viewport, { button: 0, buttons: 1 })
  playing(false)
  fireEvent.mouseUp(document, { button: 0 })
  playing(true)
  act(() => intersect(viewport, false))
  playing(false)
  act(() => intersect(viewport, true))
  playing(true)
  const visibility = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('hidden')
  fireEvent(document, new Event('visibilitychange'))
  playing(false)
  visibility.mockReturnValue('visible')
  fireEvent(document, new Event('visibilitychange'))
  playing(true)
  fireEvent.click(button('Pause autoplay'))
  visibility.mockReturnValue('hidden')
  fireEvent(document, new Event('visibilitychange'))
  visibility.mockReturnValue('visible')
  fireEvent(document, new Event('visibilitychange'))
  playing(false)
  tick(200)
  expect(active(1)).toBeInTheDocument()
  fireEvent.click(button('Play autoplay'))
  playing(true)
  tick(100)
  expect(active(2)).toBeInTheDocument()
})

test('uses one playback button that can pause and resume with the mouse or keyboard', () => {
  const { getByRole } = render(
    <>
      <Example />
      <button>Outside</button>
    </>,
  )
  const region = getByRole('region')
  pointerOver(region)
  const play = playing(false)
  expect(gallery().getAllByRole('button', { name: /autoplay/ })).toHaveLength(1)
  pointerOver(play, region)
  expect(playing(true)).toBe(play)
  act(() => region.focus())
  fireEvent.click(play)
  expect(play).toHaveFocus()
  pointerOut(play)
  playing(false)

  act(() => play.focus())
  fireEvent.click(play)
  expect(playing(true)).toHaveFocus()
  act(() => button('Next item').focus())
  playing(false)
  act(() => play.focus())
  playing(true)
  fireEvent.click(play)
  act(() => getByRole('button', { name: 'Outside' }).focus())
  playing(false)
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

test('honors reduced motion until playback is explicitly requested, and can disable autoplay', () => {
  reducedMotion = true
  vi.useFakeTimers()
  const { rerender } = render(<Example interval={100} />)
  tick(200)
  expect(active(1)).toBeInTheDocument()
  fireEvent.click(button('Play autoplay'))
  tick(100)
  expect(active(2)).toBeInTheDocument()
  rerender(<Example interval={100} autoplay={false} />)
  expect(gallery().queryByRole('button', { name: /autoplay/ })).toBeNull()
  tick(300)
  expect(active(2)).toBeInTheDocument()
})

async function deck(
  children: React.ReactNode,
  options: { another?: boolean } = {},
) {
  const view = render(
    <StrictMode>
      <Presentation>
        <Slide title="First">{children}</Slide>
        <Slide title="Second">
          {options.another && <Example aria-label="Other gallery" />}
        </Slide>
      </Presentation>
    </StrictMode>,
  )
  const root = view.container.firstElementChild as HTMLElement
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  return root
}

test('keeps independently mounted slide carousels suspended and preserves preference, selection and child state', async () => {
  const root = await deck(<Example />, { another: true })
  playing(true)
  const other = within(root.querySelector('[aria-label="Other gallery"]')!)
  playing(false, other, true)
  fireEvent.click(button('Count 0'))
  fireEvent.click(button('Next item'))
  fireEvent.click(button('Pause autoplay'))
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  expect(screen.getByLabelText('Second')).toHaveClass('present')
  playing(true, other)
  fireEvent.keyDown(root, { key: 'ArrowLeft' })
  playing(false, other, true)
  playing(false)
  expect(active(2)).toBeInTheDocument()
  fireEvent.click(button('Previous item'))
  expect(button('Count 1')).toBeInTheDocument()
})

test('pauses a carousel in hidden fragments and restores the selected item when revealed again', async () => {
  const root = await deck(
    <>
      <Fragment effect="current-visible">
        <Example interval={100} />
      </Fragment>
      <div className="fragment">Next step</div>
    </>,
  )
  vi.useFakeTimers()
  const region = root.querySelector<HTMLElement>('[aria-label="Gallery"]')!
  const scope = within(region)
  const count = scope.getByText('Count 0')
  const forward = () => fireEvent.keyDown(root, { key: 'ArrowRight' })
  const back = () => fireEvent.keyDown(root, { key: 'ArrowLeft' })

  playing(false, scope, true)
  tick(500)
  forward()
  expect(active(1, scope)).toBeInTheDocument()
  playing(true, scope)
  fireEvent.click(count)
  tick(100)
  expect(active(2, scope)).toBeInTheDocument()

  forward()
  playing(false, scope, true)
  tick(500)
  back()
  expect(active(2, scope)).toBeInTheDocument()
  playing(true, scope)
  back()
  playing(false, scope, true)
  forward()
  fireEvent.click(button('Previous item', scope))
  expect(button('Count 1', scope)).toBe(count)
})

test('suspends playback across nested tabs and restores the last visible snap after a hidden reinitialization', () => {
  vi.useFakeTimers()
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(
    function (this: HTMLElement) {
      return this.closest('.ramis-tabs-content[hidden]') ? 0 : 300
    },
  )
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(
    function (this: HTMLElement) {
      return this.matches('.ramis-carousel-slide') &&
        !this.closest('.ramis-tabs-content[hidden]')
        ? Array.from(this.parentElement!.children).indexOf(this) * 300
        : 0
    },
  )

  function TabbedGallery({ interval }: { interval: number }) {
    return (
      <Tabs>
        <TabsList aria-label="Outer">
          <TabsTrigger value="inner">Inner</TabsTrigger>
          <TabsTrigger value="away">Away</TabsTrigger>
        </TabsList>
        <TabsContent value="inner">
          <Tabs>
            <TabsList aria-label="Inner">
              <TabsTrigger value="gallery">Gallery tab</TabsTrigger>
              <TabsTrigger value="notes">Notes</TabsTrigger>
            </TabsList>
            <TabsContent value="gallery">
              <Example interval={interval} />
            </TabsContent>
            <TabsContent value="notes">Notes panel</TabsContent>
          </Tabs>
        </TabsContent>
        <TabsContent value="away">Away panel</TabsContent>
      </Tabs>
    )
  }

  const { rerender } = render(<TabbedGallery interval={100} />)
  const scope = gallery()
  const counter = button('Count 0')
  fireEvent.click(counter)
  tick(100)
  expect(active(2)).toBeInTheDocument()
  const switchTab = (name: string) =>
    fireEvent.click(screen.getByRole('tab', { name }))
  switchTab('Away')
  expect(scope.getByLabelText('Play autoplay')).toBeInTheDocument()
  expect(screen.queryByRole('region', { name: 'Gallery' })).toBeNull()
  rerender(<TabbedGallery interval={200} />)
  tick(500)
  switchTab('Inner')
  expect(active(2)).toBeInTheDocument()
  playing(true)
  tick(200)
  expect(active(3)).toBeInTheDocument()

  fireEvent.click(playing(true))
  switchTab('Notes')
  tick(500)
  switchTab('Gallery tab')
  playing(false)
  tick(500)
  expect(active(3)).toBeInTheDocument()
  fireEvent.click(button('Next item'))
  expect(button('Count 1')).toBe(counter)
})

test('closes a tab-owned expansion when a controlled tab changes and keeps the live carousel mounted', async () => {
  function Scene() {
    const [value, setValue] = useState('gallery')
    return (
      <>
        <button onClick={() => setValue('other')}>Select other</button>
        <Tabs value={value} onValueChange={setValue}>
          <TabsList aria-label="Example">
            <TabsTrigger value="gallery">Gallery tab</TabsTrigger>
            <TabsTrigger value="other">Other tab</TabsTrigger>
          </TabsList>
          <TabsContent value="gallery">
            <Example expandable />
          </TabsContent>
          <TabsContent value="other">Other panel</TabsContent>
        </Tabs>
      </>
    )
  }
  await deck(<Scene />)
  fireEvent.click(button('Count 0'))
  fireEvent.click(button('Next item'))
  fireEvent.click(button('Expand carousel'))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  fireEvent.click(screen.getByText('Select other'))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.queryByRole('region', { name: 'Gallery' })).toBeNull()
  fireEvent.click(screen.getByRole('tab', { name: 'Gallery tab' }))
  expect(active(2)).toBeInTheDocument()
  fireEvent.click(button('Previous item'))
  expect(button('Count 1')).toBeVisible()
})

test('keeps tabs inside carousel items interactive and preserves their state across carousel navigation', async () => {
  await deck(
    <Carousel autoplay={false} aria-label="Gallery">
      <CarouselItem>
        <Tabs variant="bordered">
          <TabsList aria-label="Item tabs">
            <TabsTrigger value="one">One</TabsTrigger>
            <TabsTrigger value="two">Two</TabsTrigger>
          </TabsList>
          <TabsContent value="one">First panel</TabsContent>
          <TabsContent value="two">
            <Counter />
          </TabsContent>
        </Tabs>
      </CarouselItem>
      <CarouselItem>Second item</CarouselItem>
    </Carousel>,
  )
  const two = screen.getByRole('tab', { name: 'Two' })
  expect(two.tabIndex).toBe(0)
  fireEvent.click(two)
  fireEvent.click(button('Count 0'))
  fireEvent.click(button('Next item'))
  expect(two.closest('.ramis-carousel-slide')).toHaveAttribute('inert')
  fireEvent.click(button('Previous item'))
  expect(two).toHaveAttribute('aria-selected', 'true')
  expect(button('Count 1')).toBeVisible()
})

test('uses each active overlay surface and suspends the panel during temporary laser usage', async () => {
  const root = await deck(
    <>
      <Example />
      <InfoTrigger target="detail">Details</InfoTrigger>
      <DetailPanel id="detail" title="Detail">
        <Example aria-label="Panel gallery" />
      </DetailPanel>
    </>,
  )
  const underlying = gallery()
  fireEvent.click(screen.getByRole('button', { name: 'Details' }))
  const panel = gallery('Panel gallery')
  playing(false, underlying)
  playing(true, panel)
  fireEvent.keyDown(screen.getByLabelText('Close details'), { key: 'l' })
  expect(playing(false, panel)).toHaveAttribute('aria-disabled', 'true')
  fireEvent.keyDown(root, { key: 'v' })
  playing(true, panel)
  fireEvent.click(screen.getByLabelText('Close details'))
  expect(screen.queryByRole('region', { name: 'Panel gallery' })).toBeNull()
  playing(true, underlying)
})

test('leaves arrow keys to the presentation even while carousel buttons and dots have focus', async () => {
  const root = await deck(<Example autoplay={false} />, { another: true })
  const control = button('Next item')
  fireEvent.click(control)
  expect(active(2)).toBeInTheDocument()
  act(() => control.focus())
  expect(fireEvent.keyDown(control, { key: 'ArrowRight' })).toBe(false)
  expect(screen.getByLabelText('Second')).toHaveClass('present')

  const other = gallery('Other gallery')
  const dot = button('Go to item 3 of 3', other)
  fireEvent.click(dot)
  expect(active(3, other)).toBeInTheDocument()
  act(() => dot.focus())
  expect(fireEvent.keyDown(dot, { key: 'ArrowLeft' })).toBe(false)
  expect(screen.getByLabelText('First')).toHaveClass('present')
  expect(active(2)).toBeInTheDocument()

  const slider = gallery().getByRole('slider')
  const bubbled = vi.fn()
  root.addEventListener('keydown', bubbled)
  expect(fireEvent.keyDown(slider, { key: 'ArrowRight' })).toBe(true)
  expect(bubbled).toHaveBeenCalledOnce()
  expect(active(2)).toBeInTheDocument()
  expect(screen.getByLabelText('First')).toHaveClass('present')
})

test('each annotation tool suspends playback, blocks play and drag, and preserves selection and preference', async () => {
  const root = await deck(<Example />)
  const carouselRegion = screen.getByRole('region', { name: 'Gallery' })
  fireEvent.click(button('Next item'))
  const viewport = carouselRegion.querySelector('.ramis-carousel-viewport')!
  for (const key of ['l', 'p', 'h', 'e']) {
    playing(true)
    fireEvent.keyDown(root, { key })
    const play = playing(false)
    expect(play).toHaveAttribute('aria-disabled', 'true')
    expect(play).toHaveAccessibleDescription(/annotation tool/)
    fireEvent.click(play)
    playing(false)
    fireEvent.mouseDown(viewport, { button: 0, buttons: 1 })
    fireEvent.mouseMove(document, { buttons: 1, clientX: -250 })
    fireEvent.mouseUp(document)
    expect(active(2)).toBeInTheDocument()
    fireEvent.keyDown(root, { key: 'v' })
    expect(playing(true)).not.toHaveAttribute('aria-disabled')
  }
  fireEvent.click(button('Pause autoplay'))
  fireEvent.keyDown(root, { key: 'p' })
  fireEvent.click(playing(false))
  fireEvent.keyDown(root, { key: 'v' })
  expect(playing(false)).not.toHaveAttribute('aria-disabled')
  expect(active(2)).toBeInTheDocument()
  fireEvent.click(button('Play autoplay'))
  playing(true)
})

test('keeps independent selection and playback for carousels on the same slide', async () => {
  await deck(
    <>
      <Example />
      <Example
        aria-label="Another gallery"
        variant="minimal"
        autoplay={false}
      />
    </>,
  )
  const other = gallery('Another gallery')
  fireEvent.click(button('Go to item 2 of 3', other))
  expect(active(1)).toBeInTheDocument()
  expect(active(2, other)).toBeInTheDocument()
  expect(
    other.queryByRole('button', { name: /autoplay|^(Previous|Next) item$/ }),
  ).toBeNull()
  playing(true)
})

test('moves the same interactive content through expansion, fullscreen and focus restoration', async () => {
  const root = await deck(<Example variant="overlay" dots />)
  const requestFullscreen = vi.fn()
  root.requestFullscreen = requestFullscreen
  const expand = button('Expand carousel')
  const counter = button('Count 0')
  fireEvent.click(counter)
  fireEvent.click(button('Pause autoplay'))
  fireEvent.click(expand)
  const dialog = screen.getByRole('dialog', { name: 'Expanded Gallery' })
  expect(dialog.parentElement?.parentElement).toBe(root)
  expect(requestFullscreen).not.toHaveBeenCalled()
  const slot = root.querySelector('.ramis-carousel-slot')!
  expect(slot.firstElementChild).toHaveAttribute('aria-hidden', 'true')
  expect(slot.firstElementChild).toHaveStyle({
    width: '300px',
    height: '100px',
    visibility: 'hidden',
  })
  expect(within(dialog).getByRole('button', { name: 'Count 1' })).toBe(counter)
  expect(screen.getByLabelText('Close expanded carousel')).toHaveFocus()
  const fullscreen = vi.fn<() => Element | null>().mockReturnValue(root)
  Object.defineProperty(document, 'fullscreenElement', {
    configurable: true,
    get: fullscreen,
  })
  fireEvent(document, new Event('fullscreenchange'))
  expect(root).toHaveAttribute('data-fullscreen')
  fireEvent.click(button('Next item'))
  expect(within(dialog).getByText('2 / 3')).toBeInTheDocument()
  expect(within(dialog).getByText('Execution')).toBeInTheDocument()
  playing(false)
  fireEvent.keyDown(button('Next item'), { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(slot.querySelector('div[style*="visibility: hidden"]')).toBeNull()
  expect(expand).toHaveFocus()
  expect(active(2)).toBeInTheDocument()
  expect(screen.getByLabelText('First')).toHaveClass('present')
  fireEvent.click(button('Previous item'))
  expect(button('Count 1')).toBe(counter)
  fullscreen.mockReturnValue(null)
  fireEvent(document, new Event('fullscreenchange'))
  expect(root).not.toHaveAttribute('data-fullscreen')
})

test('reopens the parent panel with its carousel selection and expandable trigger focus', async () => {
  await deck(
    <>
      <InfoTrigger target="detail">Details</InfoTrigger>
      <DetailPanel id="detail" title="Detail">
        <Example
          variant="overlay"
          style={{
            '--ramis-carousel-expanded-max-width': '75%',
            '--ramis-carousel-expanded-max-height': '70%',
          }}
        />
      </DetailPanel>
    </>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Details' }))
  const detail = screen.getByRole('dialog', { name: 'Detail' })
  expect(detail).not.toHaveClass('ramis-carousel-expanded')
  const expand = button('Expand carousel')
  fireEvent.click(expand)
  const lightbox = screen.getByRole('dialog', { name: 'Expanded Gallery' })
  expect(lightbox).toHaveClass('ramis-carousel-expanded')
  expect(
    lightbox.style.getPropertyValue('--ramis-carousel-expanded-max-width'),
  ).toBe('75%')
  expect(
    lightbox.style.getPropertyValue('--ramis-carousel-expanded-max-height'),
  ).toBe('70%')
  fireEvent.click(button('Next item'))
  fireEvent.click(
    screen.getByRole('button', { name: 'Close expanded carousel' }),
  )
  expect(screen.getByRole('dialog', { name: 'Detail' })).toBe(detail)
  expect(expand).toHaveFocus()
  expect(active(2)).toBeInTheDocument()
})

test('disconnects visibility observers and releases document listeners and autoplay on unmount', () => {
  vi.useFakeTimers()
  const add = vi.spyOn(document, 'addEventListener')
  const remove = vi.spyOn(document, 'removeEventListener')
  const { unmount } = render(<Example interval={100} />)
  tick(0)
  expect(vi.getTimerCount()).toBeGreaterThan(0)
  unmount()
  expect(disconnect).toHaveBeenCalled()
  expect(intersections.size).toBe(0)
  expect(vi.getTimerCount()).toBe(0)
  const listeners = add.mock.calls.filter(
    ([name]) => name === 'visibilitychange',
  )
  expect(listeners.length).toBeGreaterThan(0)
  for (const args of listeners) expect(remove).toHaveBeenCalledWith(...args)
})
