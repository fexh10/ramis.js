// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest'
import { Fragment, Presentation, Slide, SlideGroup } from '../src'
import type { ParallaxBackground, SlideBackground } from '../src'

const sheet = document.createElement('style')
beforeAll(() => {
  const stylesPath = join(
    dirname(fileURLToPath(import.meta.url)),
    '../src/styles',
  )
  sheet.textContent = ['layout', 'backgrounds', 'motion']
    .map((name) => readFileSync(join(stylesPath, `${name}.css`), 'utf8'))
    .join('\n')
  document.head.append(sheet)
})
afterAll(() => sheet.remove())
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.removeItem('ramis-theme')
})

async function ready(container: HTMLElement) {
  const root = container.querySelector<HTMLElement>('.ramis-root')!
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  const viewport = root.querySelector('.ramis-viewport')!
  const layer = viewport.querySelector<HTMLDivElement>(':scope > .backgrounds')!
  return { root, viewport, layer }
}

test('resolves group and slide backgrounds as whole values and leaves CSS on slide content', async () => {
  const { container } = render(
    <Presentation
      presentationTheme={{ background: { color: '#bada55' } }}
      slideNumber="c/t"
    >
      <Slide title="Global" />
      <SlideGroup
        background={{
          image: '/tile.gif',
          size: '64px',
          position: 'top left',
          repeat: 'repeat-x',
          opacity: 0,
        }}
      >
        <>
          <Slide title="GIF" />
          <SlideGroup
            background={{ gradient: 'linear-gradient(blue, purple)' }}
          >
            <Slide title="Gradient" backgroundTransition="zoom" />
            <Slide title="Override" background={{ color: 'orange' }} />
            <Slide
              title="Cleared"
              background={null}
              style={{ backgroundColor: 'pink' }}
            />
          </SlideGroup>
        </>
      </SlideGroup>
      <Slide title="Global again" />
    </Presentation>,
  )
  const { root, viewport, layer } = await ready(container)
  expect(viewport).toHaveAttribute('data-background-transition', 'fade')
  expect(layer).toHaveStyle({
    position: 'absolute',
    pointerEvents: 'none',
    zIndex: '-1',
  })
  expect(layer).toHaveProperty('childElementCount', 6)
  expect(viewport.querySelector('.slide-number')).toHaveTextContent('1 / 6')
  const slides = viewport.querySelectorAll('.ramis-canvas > section')
  expect(slides[0]).toHaveAttribute('data-background-color', '#bada55')
  expect(layer.children[0]).toHaveStyle({
    backgroundColor: 'rgb(186, 218, 85)',
  })
  expect(slides[1]).toHaveAttribute('data-background-image', '/tile.gif')
  expect(slides[1]).toHaveAttribute('data-background-opacity', '0')
  const gif = layer.children[1].firstElementChild as HTMLElement
  expect(gif.style.backgroundImage).toContain('/tile.gif')
  expect(gif.style.backgroundSize).toBe('64px auto')
  expect(gif.style.backgroundRepeat).toBe('repeat-x')
  expect(gif.style.backgroundPosition).toBe('left top')
  expect(gif.style.opacity).toBe('0')
  expect(slides[2]).toHaveAttribute(
    'data-background-gradient',
    'linear-gradient(blue, purple)',
  )
  expect(slides[2]).not.toHaveAttribute('data-background-size')
  expect(slides[2]).not.toHaveAttribute('data-background-opacity')
  expect(layer.children[2]).toHaveAttribute(
    'data-background-transition',
    'zoom',
  )
  expect((layer.children[2] as HTMLElement).style.backgroundImage).toBe(
    'linear-gradient(blue, purple)',
  )
  expect(slides[3]).toHaveAttribute('data-background-color', 'orange')
  expect(slides[3]).not.toHaveAttribute('data-background-gradient')
  expect(slides[4]).not.toHaveAttribute('data-background-color')
  expect(slides[4]).not.toHaveAttribute('data-background-gradient')
  expect(slides[4].firstElementChild).toHaveStyle({
    backgroundColor: 'rgb(255, 192, 203)',
  })
  expect(slides[5]).toHaveAttribute('data-background-color', '#bada55')

  fireEvent.keyDown(root, { key: 'End' })
  expect(layer.children[5]).toHaveClass('present')
  fireEvent.keyDown(root, { key: 'ArrowLeft' })
  expect(layer.children[4]).toHaveClass('present')
  expect(viewport.querySelector('.slide-number')).toHaveTextContent('5 / 6')
})

test('updates native backgrounds in place with respect to slide and fragment state', async () => {
  function Deck({ background }: { background: SlideBackground | null }) {
    return (
      <Presentation presentationTheme={{ background: { color: 'navy' } }}>
        <Slide title="First" />
        <SlideGroup background={background}>
          <Slide title="Changing">
            <Fragment>Current step</Fragment>
          </Slide>
        </SlideGroup>
      </Presentation>
    )
  }
  const { container, rerender } = render(
    <Deck background={{ gradient: 'linear-gradient(black, white)' }} />,
  )
  const { root, viewport, layer } = await ready(container)
  fireEvent.keyDown(root, { key: 'End' })
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  const content = viewport.querySelector('section.present')
  const fragment = screen.getByText('Current step')
  const original = layer.children[1]
  expect(fragment).toHaveClass('current-fragment')
  expect((original as HTMLElement).style.backgroundImage).toContain(
    'linear-gradient',
  )

  rerender(<Deck background={{ iframe: '/replacement.html' }} />)
  await waitFor(() =>
    expect(layer.querySelector('.present iframe')).toHaveAttribute(
      'src',
      '/replacement.html',
    ),
  )
  expect(original).not.toBeInTheDocument()
  expect(viewport.querySelector('section.present')).toBe(content)
  expect(fragment).toHaveClass('current-fragment')
  expect(
    layer.querySelector<HTMLElement>('.present')?.style.backgroundImage,
  ).toBe('')

  act(() => {
    localStorage.setItem('ramis-theme', 'dark')
    window.dispatchEvent(new StorageEvent('storage', { key: 'ramis-theme' }))
  })
  expect(root).toHaveAttribute('data-ramis-theme', 'dark')
  expect(layer.querySelector('.present iframe')).toHaveAttribute(
    'src',
    '/replacement.html',
  )
  rerender(<Deck background={null} />)
  await waitFor(() => expect(layer.querySelector('iframe')).toBeNull())
  expect(layer.querySelector('.present')).not.toHaveAttribute(
    'data-background-hash',
  )
  fireEvent.keyDown(root, { key: 'ArrowLeft' })
  expect(fragment).not.toHaveClass('visible')
  expect(layer.children[1]).toHaveClass('present')
})

test('uses Reveal video sources and lifecycle, including differing options on adjacent slides', async () => {
  const play = vi
    .spyOn(HTMLMediaElement.prototype, 'play')
    .mockResolvedValue(undefined)
  const pause = vi
    .spyOn(HTMLMediaElement.prototype, 'pause')
    .mockImplementation(() => {})
  const sources = ['/clip.mp4', '/clip.webm'] as const
  function Deck({ second = sources }: { second?: readonly string[] }) {
    return (
      <Presentation>
        <Slide
          title="Muted loop"
          background={{
            video: sources,
            muted: true,
            loop: true,
            size: 'contain',
            opacity: 0.6,
          }}
        />
        <Slide
          title="Default playback"
          background={{
            video: second,
            muted: false,
            loop: false,
            size: 'contain',
            opacity: 0.6,
          }}
        />
      </Presentation>
    )
  }
  const { container, rerender } = render(<Deck />)
  const { root, layer } = await ready(container)
  const first = layer.children[0].querySelector('video')!
  const second = layer.children[1].querySelector('video')!
  expect(
    Array.from(first.querySelectorAll('source'), (source) =>
      source.getAttribute('src'),
    ),
  ).toEqual(sources)
  expect(first).toHaveAttribute('loop')
  expect(first.muted).toBe(true)
  expect(first).toHaveStyle({ objectFit: 'contain' })
  expect(first.parentElement).toHaveStyle({ opacity: '0.6' })
  expect(second).not.toHaveAttribute('loop')
  expect(second.muted).toBe(false)
  fireEvent.loadedData(first)
  expect(play.mock.contexts).toEqual([first])

  fireEvent.keyDown(root, { key: 'End' })
  expect(pause.mock.contexts).toContain(first)
  expect(layer.querySelector('.present video')).toBe(second)
  fireEvent.loadedData(second)
  expect(play.mock.contexts).toEqual([first, second])

  Object.defineProperty(second, 'paused', { value: false })
  rerender(<Deck second={['/updated.webm']} />)
  await waitFor(() =>
    expect(layer.querySelector('.present source')).toHaveAttribute(
      'src',
      '/updated.webm',
    ),
  )
  expect(pause.mock.contexts).toContain(second)
  const replacement = layer.querySelector<HTMLVideoElement>('.present video')!
  fireEvent.loadedData(replacement)
  expect(play.mock.contexts.at(-1)).toBe(replacement)
})

test('lazy-loads iframe backgrounds, honors preload, and gives annotation tools priority', async () => {
  const attrs = vi.spyOn(Element.prototype, 'setAttribute')
  function Deck({ preloadIframes }: { preloadIframes?: boolean }) {
    return (
      <Presentation initialSlide={1} preloadIframes={preloadIframes}>
        <Slide title="Lazy" background={{ iframe: '/lazy.html' }} />
        <Slide title="Start" />
        <Slide
          title="Interactive"
          background={{
            iframe: '/interactive.html',
            interactive: true,
            preload: true,
          }}
        >
          <button>Slide control</button>
        </Slide>
      </Presentation>
    )
  }
  const { container, rerender } = render(<Deck />)
  const { root, layer, viewport } = await ready(container)
  const lazy = layer.children[0].querySelector('iframe')!
  const interactive = layer.children[2].querySelector('iframe')!
  expect(attrs.mock.calls).not.toContainEqual(['src', '/lazy.html'])
  expect(lazy).toHaveAttribute('data-src', '/lazy.html')
  expect(lazy).not.toHaveAttribute('src')
  expect(lazy).toHaveAttribute('inert')
  expect(interactive).toHaveAttribute('src', '/interactive.html')
  expect(interactive).toHaveAttribute('inert')
  expect(interactive).toHaveAttribute('tabindex', '-1')

  fireEvent.keyDown(root, { key: 'Home' })
  expect(lazy).toHaveAttribute('src', '/lazy.html')
  expect(lazy).toHaveAttribute('inert')
  fireEvent.keyDown(root, { key: 'End' })
  expect(lazy).not.toHaveAttribute('src')
  expect(interactive).not.toHaveAttribute('inert')
  expect(interactive).toHaveAttribute('title', 'Interactive')
  expect(interactive).toHaveStyle({ pointerEvents: 'auto' })
  expect(screen.getByText('Slide control').parentElement).toHaveAttribute(
    'inert',
  )
  expect(viewport.querySelector('section.present')).toHaveStyle({
    pointerEvents: 'none',
  })
  interactive.focus()
  expect(interactive).toHaveFocus()
  fireEvent.keyDown(root, { key: 'p' })
  expect(interactive).toHaveAttribute('inert')
  expect(root).toHaveFocus()
  fireEvent.keyDown(root, { key: 'v' })
  expect(interactive).not.toHaveAttribute('inert')
  fireEvent.keyDown(root, { key: 'ArrowLeft' })
  expect(interactive).toHaveAttribute('inert')
  expect(interactive).toHaveAttribute('src', '/interactive.html')

  rerender(<Deck preloadIframes={false} />)
  await waitFor(() =>
    expect(layer.children[2].querySelector('iframe')).not.toHaveAttribute(
      'src',
    ),
  )
  rerender(<Deck preloadIframes />)
  await waitFor(() =>
    expect(layer.children[0].querySelector('iframe')).toHaveAttribute(
      'src',
      '/lazy.html',
    ),
  )
})

test('applies and updates native parallax and transition configuration', async () => {
  function Deck({ parallax }: { parallax?: ParallaxBackground }) {
    return (
      <Presentation
        aspectRatio="4:3"
        initialSlide={1}
        backgroundTransition={parallax ? 'convex' : undefined}
        parallaxBackground={parallax}
      >
        <Slide title="First" />
        <Slide title="Second" backgroundTransition="none" />
        <Slide title="Third" />
      </Presentation>
    )
  }
  const { container, rerender } = render(
    <Deck
      parallax={{
        image: '/panorama.jpg',
        size: '2400px 900px',
        horizontal: 60,
        vertical: 15,
      }}
    />,
  )
  const { root, viewport, layer } = await ready(container)
  expect(viewport).toHaveAttribute('data-background-transition', 'convex')
  expect(layer.children[1]).toHaveAttribute(
    'data-background-transition',
    'none',
  )
  expect(layer.style.backgroundImage).toContain('/panorama.jpg')
  expect(layer.style.backgroundSize).toBe('2400px 900px')
  expect(layer.style.backgroundPosition).toBe('-60px 0px')
  fireEvent.keyDown(root, { key: 'End' })
  expect(layer.style.backgroundPosition).toBe('-120px 0px')

  rerender(
    <Deck
      parallax={{
        image: '/new-panorama.jpg',
        size: '2600px 900px',
        horizontal: 0,
      }}
    />,
  )
  expect(layer.style.backgroundImage).toContain('/new-panorama.jpg')
  expect(layer.style.backgroundSize).toBe('2600px 900px')
  expect(layer.style.backgroundPosition).toBe('0px 0px')
  rerender(<Deck />)
  expect(layer.style.backgroundImage).toBe('')
  expect(viewport).toHaveAttribute('data-background-transition', 'fade')
  expect(layer.children[2]).toHaveClass('present')
})
