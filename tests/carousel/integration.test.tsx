// @vitest-environment jsdom
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { Profiler } from 'react'
import { expect, test, vi } from 'vitest'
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
} from '../../src'
import { Counter, deck, Example } from './fixtures'
import { active, button, gallery, playing, tick } from './helpers'
import { setupCarousel } from './setup'

setupCarousel()

test('fragment navigation skips inactive carousel and tab renders', async () => {
  const onCarouselRender = vi.fn()
  const onTabsRender = vi.fn()
  const { container } = render(
    <Presentation showToolbar={false}>
      <Slide>
        <Fragment>Independent fragment</Fragment>
        <Profiler id="tabs" onRender={onTabsRender}>
          <Tabs>
            <TabsList>
              <TabsTrigger value="one">One</TabsTrigger>
            </TabsList>
            <TabsContent value="one">First panel</TabsContent>
          </Tabs>
        </Profiler>
      </Slide>
      <Slide>
        <Profiler id="carousel" onRender={onCarouselRender}>
          <Example autoplay={false} />
        </Profiler>
      </Slide>
    </Presentation>,
  )
  const root = container.firstElementChild!
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  onCarouselRender.mockClear()
  onTabsRender.mockClear()

  fireEvent.keyDown(root, { key: 'ArrowRight' })
  expect(screen.getByText('Independent fragment')).toHaveClass('visible')
  expect(onCarouselRender).not.toHaveBeenCalled()
  expect(onTabsRender).not.toHaveBeenCalled()
})

test('keeps independently mounted slide carousels suspended and preserves preference, selection and child state', async () => {
  const root = await deck(<Example />, { another: true })
  await waitFor(() => playing(true))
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

test.each(['highlight', 'highlight-current'] as const)(
  'allows playback before, during and after a %s step',
  async (effect) => {
    const root = await deck(
      <>
        <Fragment effect={effect}>
          <Example />
        </Fragment>
        <Fragment>Next step</Fragment>
      </>,
    )
    playing(true)
    fireEvent.keyDown(root, { key: 'ArrowRight' })
    playing(true)
    fireEvent.keyDown(root, { key: 'ArrowRight' })
    playing(true)
    fireEvent.keyDown(root, { key: 'Home' })
    playing(true)
  },
)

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

  await waitFor(() => {
    expect(button('Next item')).toBeEnabled()
    playing(true)
  })

  fireEvent.click(button('Next item'))
  expect(active(2)).toBeInTheDocument()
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

  await waitFor(() => {
    playing(true)
  })

  fireEvent.click(button('Go to item 2 of 3', other))

  await waitFor(() => {
    expect(active(1)).toBeInTheDocument()
    expect(active(2, other)).toBeInTheDocument()
  })

  expect(
    other.queryByRole('button', { name: /autoplay|^(Previous|Next) item$/ }),
  ).toBeNull()

  playing(true)
})
