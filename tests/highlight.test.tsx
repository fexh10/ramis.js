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
import { StrictMode, useState } from 'react'
import type { ReactNode } from 'react'
import { renderToString } from 'react-dom/server'
import { hydrateRoot } from 'react-dom/client'
import { afterEach, expect, test, vi } from 'vitest'
import { Presentation, Slide } from '../src'
import {
  Code,
  createHighlight,
  Highlight,
  Markdown,
  Math,
} from '../src/plugins'
import { RevealAdapter } from '../src/adapters/RevealAdapter'

const darkHighlight = createHighlight({ theme: 'github-dark' })

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

test('highlights JSX, Code and Markdown, updates and cleans up per deck', async () => {
  const refresh = vi.spyOn(RevealAdapter.prototype, 'reconcileContent')
  const errors = vi.spyOn(console, 'error')
  const configured = createHighlight({
    theme: 'github',
    languages: ['typescript', 'python'],
  })
  const view = render(
    <StrictMode>
      <Presentation plugins={[configured, Markdown]}>
        <Slide>
          <pre>
            <code className="language-typescript">{'const x = 42'}</code>
          </pre>
          <Code language="python" lineNumbers highlightLines={[2]}>
            {'x = 1\nprint(x)'}
          </Code>
        </Slide>
        <Slide markdown>{'```typescript\nconst y = 2\n```'}</Slide>
      </Presentation>
      <Presentation plugins={[darkHighlight]}>
        <Slide>
          <Code language="javascript">{'const z = 3'}</Code>
        </Slide>
      </Presentation>
    </StrictMode>,
  )
  await waitFor(() =>
    expect(
      document.querySelectorAll('.hljs-keyword').length,
    ).toBeGreaterThanOrEqual(3),
  )
  expect(
    document.querySelectorAll('[data-ramis-code-theme="github"]'),
  ).toHaveLength(3)
  expect(
    document.querySelector('[data-ramis-code-theme="github-dark"]'),
  ).toBeInTheDocument()
  await waitFor(() =>
    expect(
      document.querySelector('.ramis-code-line-highlighted'),
    ).toHaveTextContent('print(x)'),
  )
  expect(document.querySelectorAll('.ramis-code-line-number')).toHaveLength(2)
  await waitFor(() => expect(refresh).toHaveBeenCalled())
  view.rerender(
    <Presentation plugins={[configured]}>
      <Slide>
        <Code language="python">{'return 5'}</Code>
      </Slide>
    </Presentation>,
  )
  await waitFor(() =>
    expect(document.querySelector('code')).toHaveTextContent('return 5'),
  )
  view.unmount()
  expect(document.querySelectorAll('style[data-ramis-highlight]')).toHaveLength(
    0,
  )
  expect(errors).not.toHaveBeenCalled()
})

test('keeps stateful JSX mounted when Highlight finishes loading', async () => {
  const errors = vi.spyOn(console, 'error')
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  const delayed = {
    id: Highlight.id,
    async load(signal: AbortSignal) {
      await pending
      return darkHighlight.load(signal)
    },
  }
  function Counter({ children }: { children: ReactNode }) {
    const [count, setCount] = useState(0)
    return (
      <div>
        <button onClick={() => setCount(count + 1)}>{count}</button>
        {children}
      </div>
    )
  }
  const { container } = render(
    <Presentation plugins={[delayed]}>
      <Slide>
        <Counter>
          <pre>
            <code className="language-typescript">{'const x = 1'}</code>
          </pre>
        </Counter>
        <p>Other content</p>
      </Slide>
    </Presentation>,
  )
  const button = screen.getByRole('button', { name: '0' })
  fireEvent.click(button)
  release()
  await waitFor(() =>
    expect(container.querySelector('.hljs-keyword')).toHaveTextContent('const'),
  )
  expect(screen.getByRole('button', { name: '1' })).toBe(button)
  expect(errors).not.toHaveBeenCalled()
})

test('keeps source safe and renders plain text on server and for unknown languages', async () => {
  const source = '<img src=x onerror=alert(1)>\nhello'
  expect(
    renderToString(
      <Presentation plugins={[darkHighlight]}>
        <Slide>
          <Code language="javascript">{source}</Code>
        </Slide>
      </Presentation>,
    ),
  ).toContain('&lt;img')
  const view = render(
    <Presentation plugins={[Highlight]}>
      <Slide>
        <Code language="unknown">{source}</Code>
      </Slide>
    </Presentation>,
  )
  await waitFor(() =>
    expect(
      view.container.querySelector('[data-ramis-code-theme]'),
    ).toBeInTheDocument(),
  )
  expect(view.container.querySelector('code')).toHaveTextContent('hello')
  expect(view.container.querySelector('code img')).toBeNull()
})

test('hydrates plain source and updates Code with Math enabled', async () => {
  const element = (
    <StrictMode>
      <Presentation plugins={[Highlight, Math]}>
        <Slide>
          <Code language="typescript">{'const x = 1'}</Code>
        </Slide>
      </Presentation>
    </StrictMode>
  )
  const container = document.createElement('div')
  container.innerHTML = renderToString(element)
  document.body.append(container)
  const onRecoverableError = vi.fn()
  let root: ReturnType<typeof hydrateRoot> | undefined
  try {
    await act(async () => {
      root = hydrateRoot(container, element, { onRecoverableError })
    })
    await waitFor(() =>
      expect(container.querySelector('.hljs-keyword')).toHaveTextContent(
        'const',
      ),
    )
    await act(async () => {
      root?.render(
        <StrictMode>
          <Presentation plugins={[Highlight, Math]}>
            <Slide>
              <Code language="typescript">{'let x = 2'}</Code>
            </Slide>
          </Presentation>
        </StrictMode>,
      )
    })
    await waitFor(() =>
      expect(container.querySelector('code')).toHaveTextContent('let x = 2'),
    )
    expect(onRecoverableError).not.toHaveBeenCalled()
  } finally {
    await act(async () => root?.unmount())
    container.remove()
  }
})

test('styles all block forms and honors Code sizing overrides', async () => {
  const light = createHighlight({ theme: 'github', languages: ['typescript'] })
  const source = 'const first = 1\n  const longer = first + 2\n'
  const view = render(
    <>
      <Presentation plugins={[light, Markdown]}>
        <Slide>
          <Code
            language="typescript"
            lineNumbers
            highlightLines={[2]}
            width="70%"
            height={160}
            padding={12}
            borderRadius={10}
            fontSize={20}
            style={{ width: '60%' }}
            className="custom-code"
          >
            {source}
          </Code>
          <pre className="jsx-code">
            <code className="language-typescript">{source}</code>
          </pre>
        </Slide>
        <Slide markdown>
          {'```typescript\nconst first = 1\n  const longer = first + 2\n```'}
        </Slide>
      </Presentation>
      <Presentation plugins={[darkHighlight]}>
        <Slide>
          <Code language="javascript">{'let second = 2'}</Code>
        </Slide>
      </Presentation>
    </>,
  )
  await waitFor(() =>
    expect(
      view.container.querySelectorAll('pre[data-ramis-code-theme]'),
    ).toHaveLength(4),
  )
  const block = view.container.querySelector<HTMLPreElement>('.custom-code')!
  expect(block.style.width).toBe('60%')
  expect(block.style.height).toBe('160px')
  expect(block.style.padding).toBe('12px')
  expect(block.style.borderRadius).toBe('10px')
  expect(block.style.fontSize).toBe('20px')
  expect(block.querySelectorAll('.ramis-code-line')).toHaveLength(3)
  const code = block.querySelector('code')!
  expect(code.textContent?.replace(/[123]/g, '')).toContain(
    'const first = \n  const longer = first + \n',
  )
  const theme = document.querySelector<HTMLStyleElement>(
    'style[data-ramis-highlight="github"]',
  )!
  expect(theme.textContent).toContain('width: max-content; min-width: 100%')
  expect(getComputedStyle(block).overflow).toBe('auto')
  expect(getComputedStyle(block).boxSizing).toBe('border-box')
  expect(getComputedStyle(code).whiteSpace).toBe('pre')
  expect(theme.textContent).toContain('display: inline-block; min-width: 100%')
  expect(
    view.container.querySelectorAll('pre[data-ramis-code-theme="github"]'),
  ).toHaveLength(3)
  expect(
    view.container.querySelectorAll('pre[data-ramis-code-theme="github-dark"]'),
  ).toHaveLength(1)
})

test('inherits changing presentation and slide typography for every code form', async () => {
  const refresh = vi.spyOn(RevealAdapter.prototype, 'reconcileContent')
  const deck = (deckSize: number, slideSize: number) => (
    <Presentation
      plugins={[Highlight, Markdown]}
      typography={{ fontSize: deckSize }}
    >
      <Slide id="inherited">
        <pre>
          <code className="language-typescript">{'const a = 1'}</code>
        </pre>
        <Code language="typescript">{'const b = 2'}</Code>
      </Slide>
      <Slide id="local" typography={{ fontSize: slideSize }} markdown>
        {'```typescript\nconst c = 3\n```'}
      </Slide>
    </Presentation>
  )
  const view = render(deck(32, 24))
  await waitFor(() =>
    expect(
      view.container.querySelectorAll('pre[data-ramis-code-theme]'),
    ).toHaveLength(3),
  )
  const inherited = view.container.querySelector<HTMLElement>(
    '#inherited [data-ramis-typography]',
  )!
  const local = view.container.querySelector<HTMLElement>(
    '#local [data-ramis-typography]',
  )!
  const blocks = [
    ...view.container.querySelectorAll<HTMLPreElement>(
      'pre[data-ramis-code-theme]',
    ),
  ]
  expect(inherited.style.getPropertyValue('--ramis-typography-font-size')).toBe(
    '32px',
  )
  expect(local.style.getPropertyValue('--ramis-typography-font-size')).toBe(
    '24px',
  )
  for (const block of blocks) {
    expect(block.style.fontSize).toBe('')
    expect(block.style.getPropertyValue('--ramis-code-font-size')).toBe('')
  }
  const css = document.querySelector(
    'style[data-ramis-highlight]',
  )!.textContent!
  expect(css).toContain(
    'font-family: monospace; font-size: var(--ramis-code-font-size, inherit)',
  )
  expect(css).toContain('font-family: inherit; font-size: inherit')
  refresh.mockClear()
  view.rerender(deck(44, 28))
  expect(inherited.style.getPropertyValue('--ramis-typography-font-size')).toBe(
    '44px',
  )
  expect(local.style.getPropertyValue('--ramis-typography-font-size')).toBe(
    '28px',
  )
  await waitFor(() => expect(refresh).toHaveBeenCalled())
})

test('isolates deck font sizes and preserves individual and CSS overrides', async () => {
  const small = createHighlight({ fontSize: 22, languages: ['typescript'] })
  const large = createHighlight({
    fontSize: '1.5rem',
    languages: ['typescript'],
  })
  const view = render(
    <>
      <Presentation plugins={[small, Markdown]}>
        <Slide id="small">
          <pre style={{ fontSize: 18 }}>
            <code className="language-typescript">{'const a = 1'}</code>
          </pre>
          <Code language="typescript" fontSize={30} style={{ fontSize: 31 }}>
            {'const b = 2'}
          </Code>
        </Slide>
        <Slide id="markdown-font" markdown>
          {'```typescript\nconst c = 3\n```'}
        </Slide>
      </Presentation>
      <Presentation plugins={[large]}>
        <Slide id="large">
          <Code language="typescript">{'const d = 4'}</Code>
        </Slide>
      </Presentation>
    </>,
  )
  await waitFor(() =>
    expect(
      view.container.querySelectorAll('pre[data-ramis-code-theme]'),
    ).toHaveLength(4),
  )
  const blocks = [
    ...view.container.querySelectorAll<HTMLPreElement>(
      'pre[data-ramis-code-theme]',
    ),
  ]
  expect(
    blocks.map((block) =>
      block.style.getPropertyValue('--ramis-code-font-size'),
    ),
  ).toEqual(['22px', '22px', '22px', '1.5rem'])
  expect(blocks[0].style.fontSize).toBe('18px')
  expect(blocks[1].style.fontSize).toBe('31px')
  expect(blocks[2].style.fontSize).toBe('')
  expect(blocks[3].style.fontSize).toBe('')
  expect(
    document.querySelector('style[data-ramis-highlight]')!.textContent,
  ).toContain(':where([data-ramis-code-theme])')
})

test('automatically selects per-slide themes and tracks background changes', async () => {
  const view = render(
    <Presentation
      plugins={[Highlight, Markdown]}
      presentationTheme={{ background: { color: '#ffffff' } }}
    >
      <Slide id="light">
        <Code language="typescript">{'const a = 1'}</Code>
      </Slide>
      <Slide id="dark" background={{ color: '#101820' }}>
        <pre>
          <code className="language-typescript">{'const b = 2'}</code>
        </pre>
      </Slide>
      <Slide id="css-dark" style={{ backgroundColor: '#111111' }} markdown>
        {'```typescript\nconst c = 3\n```'}
      </Slide>
    </Presentation>,
  )
  const themed = (id: string) => view.container.querySelector(`#${id} pre`)
  await waitFor(() => {
    expect(themed('light')).toHaveAttribute('data-ramis-code-theme', 'github')
    expect(themed('dark')).toHaveAttribute(
      'data-ramis-code-theme',
      'github-dark',
    )
    expect(themed('css-dark')).toHaveAttribute(
      'data-ramis-code-theme',
      'github-dark',
    )
  })
  view.rerender(
    <Presentation
      plugins={[Highlight, Markdown]}
      presentationTheme={{ background: { color: '#000000' } }}
    >
      <Slide id="light">
        <Code language="typescript">{'const a = 1'}</Code>
      </Slide>
      <Slide id="dark" background={{ color: '#ffffff' }}>
        <pre>
          <code className="language-typescript">{'const b = 2'}</code>
        </pre>
      </Slide>
      <Slide id="css-dark" style={{ backgroundColor: '#ffffff' }} markdown>
        {'```typescript\nconst c = 3\n```'}
      </Slide>
    </Presentation>,
  )
  await waitFor(() => {
    expect(themed('light')).toHaveAttribute(
      'data-ramis-code-theme',
      'github-dark',
    )
    expect(themed('dark')).toHaveAttribute('data-ramis-code-theme', 'github')
    expect(themed('css-dark')).toHaveAttribute(
      'data-ramis-code-theme',
      'github',
    )
  })
})
