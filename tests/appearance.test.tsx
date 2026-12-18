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
  usePresentation,
} from '../src'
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
