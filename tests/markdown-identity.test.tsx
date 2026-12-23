// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, expect, test, vi } from 'vitest'
import { Fragment, Presentation, Slide } from '../src'
import { Markdown, MarkdownSlides } from '../src/plugins'
import type { RamisPlugin } from '../src/plugins'
import { reconcileSlides } from '../src/markdown/identity'

const join = (...slides: string[]) => slides.join('\n\n---\n\n')
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

test('matches exact slides across insertions and moves, and uniquely similar edits', () => {
  const a = '# Alpha\nThe red fox jumps over the fence.'
  const b = '# Beta\nThe blue bird flies over the river.'
  const c = '# Gamma\nA detailed report for the entire project.'
  const start = reconcileSlides(undefined, join(a, b, c))
  const edited = '# Beta\nThe blue bird flies over the quiet river.'
  const next = reconcileSlides(start, join(c, '# New', edited, a))
  expect(next.slides.map((s) => s.key)).toEqual([
    start.slides[2].key,
    3,
    start.slides[1].key,
    start.slides[0].key,
  ])
  const removed = reconcileSlides(next, join(c, a))
  expect(removed.slides.map((s) => s.key)).toEqual([
    start.slides[2].key,
    start.slides[0].key,
  ])
})

test('handles explicit IDs and ambiguous or invalid markers predictably', () => {
  const first = reconcileSlides(
    undefined,
    join('<!-- slide-id: alpha -->\n# Old', '<!-- slide-id: beta -->\n# Other'),
  )
  const second = reconcileSlides(
    first,
    join(
      '<!-- slide-id: beta -->\n# Completely changed',
      '<!-- slide-id: alpha -->\n# Replaced',
    ),
  )
  expect(second.slides.map((s) => s.key)).toEqual([
    first.slides[1].key,
    first.slides[0].key,
  ])
  expect(second.slides[0].text).not.toContain('slide-id')
  const duplicates = reconcileSlides(
    second,
    join(
      '<!-- slide-id: alpha -->\n# Same',
      '<!-- slide-id: alpha -->\n# Same',
    ),
  )
  expect(new Set(duplicates.slides.map((s) => s.key)).size).toBe(2)
  expect(duplicates.slides.every((s) => s.explicit === undefined)).toBe(true)
  const ambiguous = reconcileSlides(undefined, join('# Repeated', '# Repeated'))
  const moved = reconcileSlides(
    ambiguous,
    join('# New', '# Repeated', '# Repeated'),
  )
  expect(
    moved.slides
      .slice(1)
      .every((s) => !ambiguous.slides.some((old) => old.key === s.key)),
  ).toBe(true)
  const invalid = reconcileSlides(
    undefined,
    '<!-- slide-id: 12 bad -->\n# Title',
  )
  expect(invalid.slides[0].text).toContain('slide-id: 12 bad')
  expect(invalid.slides[0].explicit).toBeUndefined()
  const code = reconcileSlides(undefined, '```\n<!-- slide-id: alpha -->\n```')
  expect(code.slides[0].text).toContain('slide-id: alpha')
})

test('retains the active slide element and its slide key through updates and falls back on removal', async () => {
  const a = '<!-- slide-id: a -->\n# Alpha'
  const b = '<!-- slide-id: b -->\n# Beta'
  const c = '<!-- slide-id: c -->\n# Gamma'
  const Deck = ({ source }: { source: string }) => (
    <StrictMode>
      <Presentation plugins={[Markdown]} initialSlide={1} slideNumber="c/t">
        <Slide>
          <Fragment>JSX fragment</Fragment>
        </Slide>
        <MarkdownSlides source={source} />
      </Presentation>
    </StrictMode>
  )
  const view = render(<Deck source={join(a, b, c)} />)
  const root = view.container.querySelector('.ramis-root')!
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  await waitFor(() =>
    expect(root.querySelector('section.present h1')?.textContent).toBe('Alpha'),
  )
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  await waitFor(() =>
    expect(root.querySelector('section.present h1')?.textContent).toBe('Beta'),
  )
  const active = root.querySelector('section.present')!
  const slideKey = active.getAttribute('data-ramis-slide')
  view.rerender(
    <Deck source={join(c, '<!-- slide-id: b -->\n# Beta revised', a)} />,
  )
  await waitFor(() =>
    expect(root.querySelector('section.present h1')?.textContent).toBe(
      'Beta revised',
    ),
  )
  expect(root.querySelector('section.present')).toBe(active)
  expect(active).toHaveAttribute('data-ramis-slide', slideKey)
  view.rerender(<Deck source={join(c, a)} />)
  await waitFor(() => expect(active).not.toBeInTheDocument())
  expect(root.querySelector('section.present')).toBeInTheDocument()
  expect(root.querySelector('[data-ramis-fragment]')).toBeInTheDocument()
})

test('keeps the server and hydration placeholder until the selected plugin loads', async () => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const slow: RamisPlugin = {
    id: 'markdown',
    async load(signal) {
      await gate
      return Markdown.load(signal)
    },
  }
  const deck = (
    <Presentation plugins={[slow]}>
      <Slide markdown>{'# Hidden source'}</Slide>
    </Presentation>
  )
  const container = document.createElement('div')
  document.body.append(container)
  container.innerHTML = renderToString(deck)
  expect(container).toHaveTextContent('Loading Markdown…')
  expect(container).not.toHaveTextContent('# Hidden source')
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  const view = render(deck, { container, hydrate: true })
  expect(screen.getByRole('status')).toHaveTextContent('Loading Markdown')
  await act(async () => {
    release()
  })
  await waitFor(() =>
    expect(container.querySelector('h1')).toHaveTextContent('Hidden source'),
  )
  expect(errors).not.toHaveBeenCalled()
  view.unmount()
  container.remove()
})

test('shows the source after a plugin load failure', async () => {
  const fail: RamisPlugin = {
    id: 'markdown',
    async load() {
      throw new Error('failed')
    },
  }
  const onPluginError = vi.fn()
  render(
    <Presentation plugins={[fail]} onPluginError={onPluginError}>
      <Slide markdown>{'# Raw fallback'}</Slide>
    </Presentation>,
  )
  await waitFor(() => expect(onPluginError).toHaveBeenCalled())
  expect(screen.getByText('# Raw fallback')).toBeInTheDocument()
  expect(screen.queryByRole('status')).toBeNull()
})

test('preserves visible fragments in an adjacent JSX slide when Markdown slides move', async () => {
  function Deck({ source }: { source: string }) {
    return (
      <Presentation plugins={[Markdown]}>
        <Slide>
          <Fragment>First step</Fragment>
          <Fragment>Second step</Fragment>
        </Slide>
        <MarkdownSlides source={source} />
      </Presentation>
    )
  }
  const view = render(<Deck source={join('# Alpha', '# Beta')} />)
  const root = view.container.querySelector('.ramis-root')!
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  const fragment = screen.getByText('First step')
  expect(fragment).toHaveClass('visible')
  const active = root.querySelector('section.present')
  view.rerender(<Deck source={join('# Beta', '# New', '# Alpha')} />)
  await waitFor(() =>
    expect(root.querySelectorAll('section[data-ramis-slide]')).toHaveLength(4),
  )
  expect(root.querySelector('section.present')).toBe(active)
  expect(screen.getByText('First step')).toBe(fragment)
  expect(fragment).toHaveClass('visible')
})

test('retains the active unmarked slide across insertion, reorder and a small edit', async () => {
  const a = '# Alpha\nThe red fox jumps over the fence.'
  const b = '# Beta\nThe blue bird flies over the river.'
  const c = '# Gamma\nA detailed report for the entire project.'
  function Deck({ source }: { source: string }) {
    return (
      <Presentation plugins={[Markdown]} initialSlide={1}>
        <MarkdownSlides source={source} />
      </Presentation>
    )
  }
  const view = render(<Deck source={join(a, b, c)} />)
  const root = view.container.querySelector('.ramis-root')!
  await waitFor(() =>
    expect(root.querySelector('section.present h1')).toHaveTextContent('Beta'),
  )
  const active = root.querySelector('section.present')
  view.rerender(<Deck source={join('# New', c, b, a)} />)
  await waitFor(() =>
    expect(root.querySelector('section.present')).toBe(active),
  )
  expect(root.querySelector('section.present h1')).toHaveTextContent('Beta')
  view.rerender(
    <Deck
      source={join(
        '# New',
        c,
        '# Beta\nThe blue bird flies over the quiet river.',
        a,
      )}
    />,
  )
  await waitFor(() =>
    expect(root.querySelector('section.present')).toHaveTextContent(
      'quiet river',
    ),
  )
  expect(root.querySelector('section.present')).toBe(active)
})
