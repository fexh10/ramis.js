// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { StrictMode, useState } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { renderToString } from 'react-dom/server'
import { Presentation, Slide } from '../src'
import { Math, createMath } from '../src/plugins'
import { splitMath } from '../src/math/delimiters'
import { RevealAdapter } from '../src/adapters/RevealAdapter'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

test('splits all delimiters, preserves escaped and currency text', () => {
  const parts = splitMath(
    String.raw`$x$ \(y\) $$z$$ \[w\] \$no$ costs $5 and $10`,
  )
  expect(
    parts.filter((p) => p.type === 'math').map((p) => [p.value, p.display]),
  ).toEqual([
    ['x', false],
    ['y', false],
    ['z', true],
    ['w', true],
  ])
  expect(parts.at(-1)).toMatchObject({
    type: 'text',
    value: String.raw` \$no$ costs $5 and $10`,
  })
  expect(splitMath('$2$')).toMatchObject([{ type: 'math', value: '2' }])
})

test('renders JSX text, updates, isolates decks, reconciles and cleans up', async () => {
  const refresh = vi.spyOn(RevealAdapter.prototype, 'reconcileContent')
  const configured = createMath({ macros: { '\\RR': '\\mathbb{R}' } })
  function Content() {
    const [changed, setChanged] = useState(false)
    return (
      <Slide>
        <button onClick={() => setChanged(true)}>Change</button>
        {changed ? '$y$' : '$x$'}
        <p>{String.raw`\(\RR\) $$z$$ \[w\]`}</p>
        <code>$x$</code>
        <p>{String.raw`$\badcommand$`}</p>
      </Slide>
    )
  }
  const view = render(
    <StrictMode>
      <Presentation plugins={[configured]}>
        <Content />
      </Presentation>
      <Presentation plugins={[Math]}>
        <Slide>$q$</Slide>
      </Presentation>
    </StrictMode>,
  )
  await waitFor(() =>
    expect(document.querySelectorAll('.katex').length).toBe(5),
  )
  expect(document.querySelectorAll('style[data-ramis-math]')).toHaveLength(1)
  expect(screen.getByText('$x$', { selector: 'code' })).toBeInTheDocument()
  expect(screen.getByText(String.raw`$\badcommand$`)).toBeInTheDocument()
  expect(refresh).toHaveBeenCalled()
  fireEvent.click(screen.getByText('Change'))
  await waitFor(() =>
    expect(document.querySelector('annotation')?.textContent).toBe('y'),
  )
  view.unmount()
  expect(document.querySelector('style[data-ramis-math]')).toBeNull()
})

test('server rendering leaves source intact', () => {
  expect(
    renderToString(
      <Presentation plugins={[Math]}>
        <Slide>$x$</Slide>
      </Presentation>,
    ),
  ).toContain('$x$')
})

test('keeps stateful JSX mounted when Math finishes loading', async () => {
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  const delayed = {
    id: Math.id,
    async load(signal: AbortSignal) {
      await pending
      return Math.load(signal)
    },
  }
  function Counter() {
    const [count, setCount] = useState(0)
    return <button onClick={() => setCount(count + 1)}>{count}</button>
  }
  const { container } = render(
    <Presentation plugins={[delayed]}>
      <Slide>
        <Counter />
        {'$x^2$'}
      </Slide>
    </Presentation>,
  )
  const button = screen.getByRole('button', { name: '0' })
  fireEvent.click(button)
  release()
  await waitFor(() => expect(container.querySelector('.katex')).not.toBeNull())
  expect(screen.getByRole('button', { name: '1' })).toBe(button)
})

test('hydrates the server source before rendering math', async () => {
  const deck = (
    <Presentation plugins={[Math]}>
      <Slide>Energy $E = mc^2$.</Slide>
    </Presentation>
  )
  const container = document.createElement('div')
  document.body.append(container)
  container.innerHTML = renderToString(deck)
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  const view = render(deck, { container, hydrate: true })
  await waitFor(() => expect(container.querySelector('.katex')).not.toBeNull())
  expect(errors).not.toHaveBeenCalled()
  const formula = container.querySelector('.katex')!
  expect(formula.closest('section')?.textContent).toContain('Energy')
  expect(formula.parentElement?.parentElement?.textContent).toContain('Energy')
  view.unmount()
  container.remove()
})
