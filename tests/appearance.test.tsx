// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest'
import {
  Carousel,
  CarouselItem,
  DetailPanel,
  Fragment,
  Highlight,
  InfoTrigger,
  Presentation,
  Slide,
  SlideGroup,
  Tabs,
  TabsList,
  TabsTrigger,
  presentationThemes,
  usePresentation,
} from '../src'
import type { CarouselProps, PresentationTheme } from '../src'
import { Counter } from './carousel/fixtures'
import { setupCarousel } from './carousel/setup'

setupCarousel()

const sheet = document.createElement('style')
beforeAll(() => {
  const styles = [
    'index',
    'carousel',
    'layout',
    'motion',
    'overlay',
    'tabs',
    'toolbar',
  ].map((name) =>
    readFileSync(
      join(
        dirname(fileURLToPath(import.meta.url)),
        '../src/styles',
        `${name}.css`,
      ),
      'utf8',
    ).replace(/^@import .+$/gm, ''),
  )
  sheet.textContent = [
    ...styles,
    '.slide-css { --ramis-carousel-control-size: 64px; --slide-scale: 0.5; }',
    '.carousel-css { --ramis-tabs-indicator-color: seagreen; }',
    '.explicit-progress .progress { --ramis-progress-color: purple; }',
    '.slide-progress { --ramis-progress-color: orange; }',
    '.explicit-number .slide-number { --ramis-slide-number-font-size: 24px; }',
  ].join('\n')
  document.head.append(sheet)
})
afterAll(() => sheet.remove())
afterEach(() => localStorage.removeItem('ramis-theme'))

async function ready(container: HTMLElement) {
  const root = container.querySelector('.ramis-root')!
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  return root
}

const css = (element: Element, property: string) =>
  getComputedStyle(element).getPropertyValue(property)

test.each(['classic', 'minimal'] satisfies CarouselProps['variant'][])(
  'keeps overlay positioning out of a nested %s Carousel',
  (variant) => {
    render(
      <Carousel
        variant="overlay"
        aria-label="Outer"
        autoplay={false}
        style={{ '--ramis-carousel-control-size': '48px' }}
      >
        <CarouselItem>
          <Carousel
            variant={variant}
            aria-label="Inner"
            arrows
            expandable
            autoplay={false}
          >
            <CarouselItem>Inner first</CarouselItem>
            <CarouselItem>Inner second</CarouselItem>
          </Carousel>
        </CarouselItem>
        <CarouselItem>Outer second</CarouselItem>
      </Carousel>,
    )
    const outer = screen.getByRole('region', { name: 'Outer' })
    const inner = within(screen.getByRole('region', { name: 'Inner' }))
    const outerNext = outer.querySelector(
      ':scope > .ramis-carousel-frame > .ramis-carousel-next',
    )!
    const innerNext = inner.getByRole('button', { name: 'Next item' })
    expect(outerNext).toHaveStyle({ position: 'absolute', top: '50%' })
    expect(innerNext).not.toHaveStyle({ position: 'absolute' })
    expect(innerNext).not.toHaveStyle({ top: '50%' })
    expect(innerNext).toHaveStyle({ inlineSize: '48px' })
    expect(
      inner.getByRole('button', { name: 'Expand carousel' }).parentElement,
    ).not.toHaveStyle({ position: 'absolute' })
  },
)

test('applies expanded layout only to the Carousel moved into the lightbox', () => {
  render(
    <Carousel variant="overlay" aria-label="Outer" autoplay={false}>
      <CarouselItem>
        <Carousel aria-label="Inner" autoplay={false}>
          <CarouselItem>
            <img src="/example.png" alt="Inner image" />
          </CarouselItem>
          <CarouselItem>Inner second</CarouselItem>
        </Carousel>
      </CarouselItem>
      <CarouselItem>Outer second</CarouselItem>
    </Carousel>,
  )
  const outer = screen.getByRole('region', { name: 'Outer' })
  const inner = screen.getByRole('region', { name: 'Inner' })
  const outerViewport = outer.querySelector(
    ':scope > .ramis-carousel-frame > .ramis-carousel-viewport',
  )
  const innerViewport = inner.querySelector('.ramis-carousel-viewport')
  const innerTrack = inner.querySelector('.ramis-carousel-track')
  const innerItem = within(inner).getByAltText('Inner image').parentElement

  fireEvent.click(
    within(outer).getByRole('button', { name: 'Expand carousel' }),
  )
  const dialog = screen.getByRole('dialog', { name: 'Expanded Outer' })
  expect(dialog).toContainElement(outer)
  expect(outer).toContainElement(inner)
  expect(outerViewport).toHaveStyle({ display: 'grid' })
  expect(innerViewport).not.toHaveStyle({ display: 'grid' })
  expect(innerTrack).toHaveStyle({ height: '100%' })
  expect(innerItem).not.toHaveStyle({ display: 'grid' })
  expect(innerItem).not.toHaveStyle({ overflow: 'auto' })

  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Close expanded carousel' }),
  )
  expect(outerViewport).not.toHaveStyle({ display: 'grid' })
})

test('resolves progress color through the active slide, nested groups and Presentation', async () => {
  function Deck({
    global = 'navy',
    slide = 'crimson',
  }: {
    global?: string
    slide?: string
  }) {
    return (
      <Presentation
        progress
        style={{ '--ramis-progress-color': global || undefined }}
        presentationTheme={presentationThemes.academic}
      >
        <Slide id="global" />
        <SlideGroup style={{ '--ramis-progress-color': 'teal' }}>
          <Slide id="outer" />
          <SlideGroup style={{ '--ramis-progress-color': 'green' }}>
            <Slide id="inner" />
            <Slide
              id="local"
              style={{ '--ramis-progress-color': slide || undefined }}
            />
          </SlideGroup>
        </SlideGroup>
        <Slide id="accent" accentColor="purple" />
      </Presentation>
    )
  }
  const { container, rerender } = render(<Deck />)
  const root = await ready(container)
  const progress = root.querySelector('.progress')!
  const viewport = progress.parentElement!
  expect(progress).toHaveStyle({ color: 'rgb(0, 0, 128)' })
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  expect(progress).toHaveStyle({ color: 'rgb(0, 128, 128)' })
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  expect(progress).toHaveStyle({ color: 'rgb(0, 128, 0)' })
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  expect(progress).toHaveStyle({ color: 'rgb(220, 20, 60)' })
  expect(
    css(root.querySelector('#global > div')!, '--ramis-progress-color'),
  ).toBe('navy')

  rerender(<Deck slide="blue" />)
  expect(progress).toHaveStyle({ color: 'rgb(0, 0, 255)' })
  rerender(<Deck slide="" />)
  expect(progress).toHaveStyle({ color: 'rgb(0, 128, 0)' })
  const content = root.querySelector('#local > div')!
  // The merged group value is inline. Use the ungrouped slide for a class update.
  fireEvent.keyDown(root, { key: 'End' })
  expect(progress).toHaveStyle({ color: 'rgb(0, 0, 128)' })
  expect(css(content, '--ramis-progress-color')).toBe('green')
  rerender(<Deck global="" slide="" />)
  expect(progress).toHaveStyle({ color: 'rgb(128, 0, 128)' })
  const accent = root.querySelector('#accent > div')!
  accent.classList.add('slide-progress')
  await waitFor(() =>
    expect(progress).toHaveStyle({ color: 'rgb(255, 165, 0)' }),
  )
  accent.classList.remove('slide-progress')
  await waitFor(() =>
    expect(progress).toHaveStyle({ color: 'rgb(128, 0, 128)' }),
  )

  // Reveal derives the destination from the click coordinate and viewport width.
  Object.defineProperty(viewport, 'offsetWidth', {
    configurable: true,
    value: 500,
  })
  fireEvent.click(progress, { clientX: 150 })
  expect(progress).toHaveStyle({ color: 'rgb(0, 128, 128)' })
  expect(root.querySelector('.progress')).toBe(progress)
})

test('merges appearance per property, with explicit CSS winning within each scope', async () => {
  const { container } = render(
    <Presentation
      className="custom-root"
      style={{ '--site-token': '10px', maxWidth: 1200 }}
      presentationTheme={{
        accentColor: 'red',
        highlightColor: 'purple',
        color: 'black',
        fontFamily: 'serif',
        style: {
          '--ramis-accent-color': 'blue',
          color: 'navy',
          lineHeight: 1.4,
        },
      }}
    >
      <Slide id="one" />
      <SlideGroup
        accentColor="teal"
        style={{ '--group-token': '12px', fontFamily: 'monospace' }}
      >
        <>
          <Slide id="two" />
          <SlideGroup
            highlightColor="orange"
            style={{ '--group-token': '14px' }}
          >
            <Slide id="three" />
            <Slide
              id="four"
              className="custom-content"
              accentColor="green"
              color="maroon"
              fontFamily="sans-serif"
              style={{
                '--ramis-highlight-color': 'crimson',
                fontFamily: 'cursive',
                margin: 8,
              }}
            />
          </SlideGroup>
        </>
      </SlideGroup>
      <Slide id="five" />
    </Presentation>,
  )
  const root = await ready(container)
  expect(root).toHaveClass('custom-root')
  expect(root).toHaveStyle({ maxWidth: '1200px', '--site-token': '10px' })
  expect(root).not.toHaveStyle({ color: 'rgb(0, 0, 128)' })
  const slides = root.querySelectorAll('.ramis-canvas > section > div')
  expect(
    Array.from(slides, (slide) => css(slide, '--ramis-accent-color')),
  ).toEqual(['blue', 'teal', 'teal', 'green', 'blue'])
  expect(
    Array.from(slides, (slide) => css(slide, '--ramis-highlight-color')),
  ).toEqual(['purple', 'purple', 'orange', 'crimson', 'purple'])
  expect(slides[0]).toHaveStyle({
    color: 'rgb(0, 0, 128)',
    fontFamily: 'serif',
  })
  expect(slides[1]).toHaveStyle({
    '--group-token': '12px',
    fontFamily: 'monospace',
  })
  expect(slides[2]).toHaveStyle({
    '--group-token': '14px',
    fontFamily: 'monospace',
  })
  expect(slides[3]).toHaveClass('custom-content')
  expect(slides[3]).toHaveStyle({
    color: 'rgb(128, 0, 0)',
    fontFamily: 'cursive',
    margin: '8px',
  })
  expect(slides[3].getAttribute('style')).toContain('line-height: 1.4')
  expect(css(slides[4], '--group-token')).toBe('')
})

function SlideList() {
  const { slides, currentSlide } = usePresentation()
  return (
    <output>
      {slides.map(({ id }) => id).join(',')} · {currentSlide?.id}
    </output>
  )
}

test('navigates grouped sections and their fragments in order while updating progress color', async () => {
  function Deck({ className }: { className?: string }) {
    return (
      <Presentation
        className={className}
        initialSlide={2}
        slideNumber="c/t"
        progress
      >
        <Slide id="a" title="Alpha">
          <SlideList />
        </Slide>
        <SlideGroup accentColor="teal">
          <Slide id="b" title="Beta">
            <Fragment>Beta step</Fragment>
          </Slide>
          <>
            <SlideGroup accentColor="green">
              <Slide
                id="c"
                title="Gamma"
                style={{ '--ramis-progress-color': 'orange' }}
              />
            </SlideGroup>
          </>
        </SlideGroup>
      </Presentation>
    )
  }
  const { container, rerender } = render(<Deck />)
  const root = await ready(container)
  const number = root.querySelector('.slide-number')
  const progress = root.querySelector('.progress')!
  const fragment = screen.getByText('Beta step')
  expect(
    Array.from(root.querySelectorAll('.ramis-canvas > *'), (slide) => [
      slide.tagName,
      slide.id,
    ]),
  ).toEqual([
    ['SECTION', 'a'],
    ['SECTION', 'b'],
    ['SECTION', 'c'],
  ])
  expect(container.querySelector('output')).toHaveTextContent('a,b,c · c')
  expect(number).toHaveTextContent('3 / 3')
  expect(progress).toHaveStyle({ color: 'rgb(255, 165, 0)' })

  fireEvent.keyDown(root, { key: 'ArrowLeft' })
  expect(number).toHaveTextContent('2 / 3')
  expect(progress).toHaveStyle({ color: 'rgb(0, 128, 128)' })
  expect(fragment).toHaveClass('visible')
  fireEvent.keyDown(root, { key: 'ArrowLeft' })
  expect(number).toHaveTextContent('2 / 3')
  expect(fragment).not.toHaveClass('visible')
  fireEvent.click(screen.getByRole('button', { name: 'Go to slide' }))
  fireEvent.click(screen.getByRole('menuitemradio', { name: /Alpha/ }))
  expect(number).toHaveTextContent('1 / 3')
  expect(progress).toHaveStyle({ color: 'rgb(120, 152, 206)' })
  fireEvent.keyDown(root, { key: 'End' })
  expect(number).toHaveTextContent('3 / 3')
  expect(progress).toHaveStyle({ color: 'rgb(255, 165, 0)' })

  rerender(<Deck className="explicit-progress" />)
  expect(progress).toHaveStyle({ color: 'rgb(128, 0, 128)' })
  fireEvent.keyDown(root, { key: 'ArrowLeft' })
  expect(progress).toHaveStyle({ color: 'rgb(128, 0, 128)' })
})

test('renders inline highlights and keeps highlight fragments visible throughout navigation', async () => {
  const { container } = render(
    <Presentation
      presentationTheme={{ highlightColor: 'teal', color: 'black' }}
    >
      <Slide>
        <Highlight className="emphasis">
          <em>Static</em> highlight
        </Highlight>
        <Highlight style={{ '--ramis-highlight-color': 'purple' }}>
          Local highlight
        </Highlight>
        <Fragment as="span" effect="highlight">
          Persistent
        </Fragment>
        <Fragment as="span" effect="highlight-current">
          Current
        </Fragment>
        <Fragment as="span" effect="highlight-blue">
          Named
        </Fragment>
      </Slide>
    </Presentation>,
  )
  const root = await ready(container)
  const mark = screen.getByText('Static').closest('mark')
  const persistent = screen.getByText('Persistent')
  const current = screen.getByText('Current')
  const named = screen.getByText('Named')
  expect(mark).toHaveClass('emphasis')
  expect(mark).toHaveStyle({
    color: 'rgb(0, 128, 128)',
    backgroundColor: 'rgba(0, 0, 0, 0)',
  })
  expect(screen.getByText('Local highlight')).toHaveStyle({
    color: 'rgb(128, 0, 128)',
  })
  for (const fragment of [persistent, current, named]) {
    expect(fragment).toBeVisible()
    expect(fragment).toHaveStyle({ color: 'rgb(0, 0, 0)' })
  }

  fireEvent.keyDown(root, { key: 'ArrowRight' })
  expect(persistent).toHaveStyle({ color: 'rgb(0, 128, 128)' })
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  expect(current).toHaveStyle({ color: 'rgb(0, 128, 128)' })
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  expect(current).toHaveStyle({ color: 'rgb(0, 0, 0)' })
  expect(named).toHaveStyle({ color: 'rgb(27, 145, 255)' })
  expect(persistent).toHaveStyle({ color: 'rgb(0, 128, 128)' })
  fireEvent.keyDown(root, { key: 'ArrowLeft' })
  expect(current).toHaveStyle({ color: 'rgb(0, 128, 128)' })
})

test('styles panel and expanded carousel content while preserving mounted controls and interface colors', async () => {
  function Deck({ highlightColor }: { highlightColor: string }) {
    return (
      <Presentation
        presentationTheme={{
          color: 'navy',
          fontFamily: 'monospace',
          highlightColor,
        }}
      >
        <SlideGroup accentColor="teal">
          <Slide className="slide-css">
            <Tabs>
              <TabsList aria-label="Overview">
                <TabsTrigger value="summary">Summary</TabsTrigger>
              </TabsList>
            </Tabs>
            <InfoTrigger target="details" />
            <DetailPanel id="details" title="Details">
              <Highlight>Panel highlight</Highlight>
              <div className="carousel-css">
                <Carousel
                  expandable
                  autoplay={false}
                  style={{ '--ramis-carousel-dot-active': 'orange' }}
                >
                  <CarouselItem>
                    <Tabs>
                      <TabsList aria-label="Options">
                        <TabsTrigger value="one">One</TabsTrigger>
                      </TabsList>
                    </Tabs>
                    <Highlight>Carousel highlight</Highlight>
                    <Counter />
                  </CarouselItem>
                  <CarouselItem>Next image</CarouselItem>
                </Carousel>
              </div>
            </DetailPanel>
          </Slide>
        </SlideGroup>
      </Presentation>
    )
  }
  const { container, rerender } = render(<Deck highlightColor="purple" />)
  const root = await ready(container)
  const trigger = screen.getByRole('button', { name: 'More information' })
  const toolbar = root.querySelector('.ramis-toolbar')!
  expect(trigger).toHaveStyle({ color: 'rgb(0, 128, 128)' })
  expect(screen.getByRole('tab', { name: 'Summary' })).toHaveStyle({
    borderBlockEndColor: 'rgb(0, 128, 128)',
  })
  expect(toolbar).toHaveStyle({ color: 'rgb(24, 35, 54)' })
  fireEvent.click(trigger)
  const detail = screen.getByRole('dialog', { name: 'Details' })
  const highlight = within(detail).getByText('Panel highlight')
  expect(highlight).toHaveStyle({
    color: 'rgb(128, 0, 128)',
    fontFamily: 'monospace',
  })
  expect(detail).toHaveStyle({ color: 'rgb(24, 35, 54)' })

  const counter = screen.getByRole('button', { name: 'Count 0' })
  fireEvent.click(counter)
  fireEvent.click(screen.getByRole('button', { name: 'Expand carousel' }))
  const lightbox = screen.getByRole('dialog', { name: 'Expanded Carousel' })
  const gallery = within(lightbox).getByRole('region')
  expect(within(gallery).getByRole('button', { name: 'Count 1' })).toBe(counter)
  expect(within(gallery).getByRole('tab', { name: 'One' })).toHaveStyle({
    borderBlockEndColor: 'rgb(46, 139, 87)',
  })
  expect(css(gallery, '--ramis-carousel-dot-active')).toBe('orange')
  expect(css(gallery, '--ramis-carousel-control-size')).toBe('64px')
  expect(css(gallery, '--ramis-accent-color')).toBe('teal')
  expect(css(gallery, '--slide-scale')).toBe('')
  expect(gallery).toHaveStyle({
    color: 'rgb(0, 0, 128)',
    fontFamily: 'monospace',
  })

  rerender(<Deck highlightColor="crimson" />)
  expect(within(gallery).getByText('Carousel highlight')).toHaveStyle({
    color: 'rgb(220, 20, 60)',
  })
  expect(within(gallery).getByRole('button', { name: 'Count 1' })).toBe(counter)
  act(() => {
    localStorage.setItem('ramis-theme', 'dark')
    window.dispatchEvent(new StorageEvent('storage', { key: 'ramis-theme' }))
  })
  expect(root).toHaveAttribute('data-ramis-theme', 'dark')
  expect(toolbar).toHaveStyle({ color: 'rgb(226, 232, 240)' })
  expect(lightbox).toHaveStyle({ color: 'rgb(226, 232, 240)' })
  expect(within(gallery).getByText('Carousel highlight')).toHaveStyle({
    color: 'rgb(220, 20, 60)',
  })
  expect(trigger).toHaveStyle({ color: 'rgb(0, 128, 128)' })

  fireEvent.click(
    within(lightbox).getByRole('button', { name: 'Close expanded carousel' }),
  )
  expect(within(detail).getByRole('button', { name: 'Count 1' })).toBe(counter)
  expect(highlight).toHaveStyle({ color: 'rgb(220, 20, 60)' })
})

test('extends a preset and resolves indicator tokens from the active slide', async () => {
  const academic = presentationThemes.academic
  const custom: PresentationTheme = {
    ...academic,
    highlightColor: '#15803d',
    style: { ...academic.style, '--ramis-slide-number-font-size': '20px' },
  }

  function Deck({
    className,
    indicators = true,
  }: {
    className?: string
    indicators?: boolean
  }) {
    return (
      <Presentation
        className={className}
        presentationTheme={custom}
        slideNumber={indicators && 'c/t'}
        progress={indicators}
      >
        <Slide>
          <Highlight>Custom highlight</Highlight>
        </Slide>
        <SlideGroup
          accentColor="teal"
          style={{ '--ramis-slide-number-offset-x': '40px' }}
        >
          <SlideGroup style={{ '--ramis-progress-height': '8px' }}>
            <Slide />
            <Slide
              accentColor="green"
              background={{ color: '#ffffff' }}
              style={{
                '--ramis-progress-color': 'crimson',
                '--ramis-slide-number-color': 'navy',
              }}
            />
          </SlideGroup>
        </SlideGroup>
      </Presentation>
    )
  }

  const { container, rerender } = render(<Deck />)
  const root = await ready(container)
  const number = root.querySelector('.slide-number')!
  const progress = root.querySelector('.progress')!
  const background = () => root.querySelector('.slide-background.present')
  expect(background()).toHaveStyle({ backgroundColor: 'rgb(248, 250, 252)' })
  expect(screen.getByText('Custom highlight')).toHaveStyle({
    color: 'rgb(21, 128, 61)',
  })
  expect(academic.highlightColor).toBe('#2563eb')
  expect(academic.style['--ramis-slide-number-font-size']).toBe('17px')
  expect(number).toHaveTextContent('1 / 3')
  expect(number).toHaveStyle({
    color: 'rgb(71, 85, 105)',
    fontFamily: academic.style['--ramis-slide-number-font-family'],
    fontWeight: '600',
    fontSize: '20px',
  })
  expect(css(number, '--ramis-slide-number-offset')).toBe('20px')
  expect(progress).toHaveStyle({
    color: 'rgb(49, 94, 157)',
    backgroundColor: 'rgb(220, 231, 243)',
    height: '4px',
  })

  fireEvent.keyDown(root, { key: 'ArrowRight' })
  expect(number).toHaveTextContent('2 / 3')
  expect(css(number, '--ramis-slide-number-offset-x')).toBe('40px')
  expect(progress).toHaveStyle({ color: 'rgb(0, 128, 128)', height: '8px' })

  fireEvent.keyDown(root, { key: 'ArrowRight' })
  expect(background()).toHaveStyle({ backgroundColor: 'rgb(255, 255, 255)' })
  expect(number).toHaveStyle({ color: 'rgb(0, 0, 128)' })
  expect(progress).toHaveStyle({ color: 'rgb(220, 20, 60)' })

  rerender(<Deck className="explicit-number explicit-progress" />)
  expect(number).toHaveStyle({ fontSize: '24px' })
  expect(progress).toHaveStyle({ color: 'rgb(128, 0, 128)' })
  rerender(<Deck />)
  fireEvent.keyDown(root, { key: 'Home' })
  expect(css(number, '--ramis-slide-number-offset-x')).toBe('')
  expect(number).toHaveStyle({ fontSize: '20px', color: 'rgb(71, 85, 105)' })
  expect(progress).toHaveStyle({ color: 'rgb(49, 94, 157)', height: '4px' })

  rerender(<Deck indicators={false} />)
  expect(number).toHaveStyle({ display: 'none' })
  expect(progress).toHaveStyle({ display: 'none' })
})

test('applies Midnight to panel and expanded carousel content across interface preferences', async () => {
  const { container, rerender } = render(
    <Presentation presentationTheme={presentationThemes.midnight}>
      <Slide>
        <InfoTrigger target="midnight" />
        <DetailPanel id="midnight" title="Midnight details">
          <Carousel
            counter
            expandable
            style={{ '--ramis-carousel-counter-color': 'yellow' }}
          >
            <CarouselItem caption="Midnight caption">
              <Tabs variant="pills">
                <TabsList aria-label="Panel options">
                  <TabsTrigger value="one">Selected</TabsTrigger>
                  <TabsTrigger value="two">Unselected</TabsTrigger>
                </TabsList>
              </Tabs>
              <Highlight>Midnight highlight</Highlight>
            </CarouselItem>
            <CarouselItem>Second item</CarouselItem>
          </Carousel>
        </DetailPanel>
      </Slide>
    </Presentation>,
  )
  const root = await ready(container)
  const trigger = screen.getByRole('button', { name: 'More information' })
  const toolbar = root.querySelector('.ramis-toolbar')
  expect(trigger).toHaveStyle({
    color: 'rgb(56, 189, 248)',
    backgroundColor: 'rgb(36, 52, 75)',
  })
  expect(toolbar).toHaveStyle({ color: 'rgb(24, 35, 54)' })
  fireEvent.click(trigger)
  const details = screen.getByRole('dialog', { name: 'Midnight details' })
  const panelStyle = {
    color: 'rgb(241, 245, 249)',
    backgroundColor: 'rgb(15, 23, 42)',
    fontFamily: presentationThemes.midnight.fontFamily,
  }
  expect(details.querySelector('.ramis-panel-content')).toHaveStyle(panelStyle)
  expect(details).toHaveStyle({
    color: 'rgb(24, 35, 54)',
    backgroundColor: 'rgb(255, 255, 255)',
  })

  fireEvent.click(
    within(details).getByRole('button', { name: 'Expand carousel' }),
  )
  const expanded = screen.getByRole('dialog', { name: 'Expanded Carousel' })
  expect(expanded.querySelector('.ramis-panel-content')).toHaveStyle(panelStyle)
  expect(within(expanded).getByRole('tab', { name: 'Selected' })).toHaveStyle({
    color: 'rgb(196, 234, 255)',
    backgroundColor: 'rgb(36, 52, 75)',
  })
  expect(within(expanded).getByRole('tab', { name: 'Unselected' })).toHaveStyle(
    {
      color: 'rgb(179, 196, 218)',
    },
  )
  expect(within(expanded).getByText('Midnight caption')).toHaveStyle({
    color: 'rgb(179, 196, 218)',
  })
  expect(expanded.querySelector('.ramis-carousel-counter')).toHaveStyle({
    color: 'rgb(255, 255, 0)',
  })
  expect(within(expanded).getByText('Midnight highlight')).toHaveStyle({
    color: 'rgb(251, 191, 36)',
  })

  act(() => {
    localStorage.setItem('ramis-theme', 'dark')
    window.dispatchEvent(new StorageEvent('storage', { key: 'ramis-theme' }))
  })
  expect(root).toHaveAttribute('data-ramis-theme', 'dark')
  expect(toolbar).toHaveStyle({ color: 'rgb(226, 232, 240)' })
  expect(expanded).toHaveStyle({
    color: 'rgb(226, 232, 240)',
    backgroundColor: 'rgb(32, 45, 64)',
  })
  expect(expanded.querySelector('.ramis-panel-content')).toHaveStyle(panelStyle)

  rerender(
    <Presentation presentationTheme={presentationThemes.minimal}>
      <Slide />
    </Presentation>,
  )
  expect(root).toHaveAttribute('data-ramis-theme', 'dark')
  expect(toolbar).toHaveStyle({ color: 'rgb(226, 232, 240)' })
})
