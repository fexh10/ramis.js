// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { StrictMode, useState } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, expect, test, vi } from 'vitest'
import { Fragment, Presentation, Slide, usePresentation } from '../src'
import { Markdown, MarkdownSlides, Math } from '../src/plugins'
import { splitSlides } from '../src/markdown/separators'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

test('separates standalone lines but ignores fenced and indented code', () => {
  const source =
    '# One\n\n```md\n---\n```\n\n~~~\n---\n~~~\n    ---\n\n---\n\n# Two'
  expect(splitSlides(source)).toHaveLength(2)
  expect(splitSlides('a\n***\nb', '***')).toEqual(['a', 'b'])
  expect(splitSlides('a\n----\nb')).toHaveLength(1)
  expect(splitSlides('- ```md\n  ---\n  ```\n\n---\n# Next')).toHaveLength(2)
  expect(splitSlides('```md\n    ```\n---\n```\n---\n# Next')).toHaveLength(2)
})

test('preserves ordinary Markdown without Math and renders task markers once', async () => {
  render(
    <Presentation plugins={[Markdown]}>
      <Slide markdown>
        {'Price $item *with emphasis*$\n\n- [x] Done\n- [ ] Todo'}
      </Slide>
    </Presentation>,
  )
  expect(
    await screen.findByText('with emphasis', { selector: 'em' }),
  ).toBeVisible()
  const completed = screen.getByRole('checkbox', { name: 'Completed task' })
  expect(completed).toBeChecked()
  expect(completed).toBeDisabled()
  expect(
    screen.getByRole('checkbox', { name: 'Incomplete task' }),
  ).not.toBeChecked()
  expect(screen.getByText('Done', { selector: 'li' })).toHaveTextContent(
    /^Done$/,
  )
})

test('renders Markdown safely with math, code, tables, links and images', async () => {
  const source = String.raw`# Welcome

**Bold** and *emphasis* with $E = mc^2$ and \(x_1\).

$$\frac{1}{2}$$

\[\int_0^1 x\,dx\]

| Name | Value |
| --- | ---: |
| One | 1 |

[Safe](https://example.com) [bad](javascript:alert(1)) [obfuscated](java&#x09;script:alert(1)) ![image](https://example.com/image.png) ![bad image](javascript:alert(1))

<script>alert('x')</script>

\`$notMath$\`

\`\`\`
\\(not math\\)
---
\`\`\`
`.replaceAll('\\`', '`')
  const view = render(
    <Presentation plugins={[Markdown, Math]}>
      <Slide markdown>{source}</Slide>
    </Presentation>,
  )
  expect(
    await screen.findByRole('heading', { name: 'Welcome' }),
  ).toBeInTheDocument()
  await waitFor(() =>
    expect(view.container.querySelectorAll('.katex')).toHaveLength(4),
  )
  expect(screen.getByText('Bold').tagName).toBe('STRONG')
  expect(screen.getByRole('table')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Safe' })).toHaveAttribute(
    'href',
    'https://example.com',
  )
  expect(screen.queryByRole('link', { name: 'bad' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'obfuscated' })).toBeNull()
  expect(screen.getByRole('img', { name: 'image' })).toHaveAttribute(
    'src',
    'https://example.com/image.png',
  )
  expect(screen.queryByRole('img', { name: 'bad image' })).toBeNull()
  expect(view.container.querySelector('script')).toBeNull()
  expect(view.container.querySelector('pre code')?.textContent).toContain('---')
  expect(view.container.querySelector('code')?.textContent).toBe('$notMath$')
})

test('mixes JSX, fragments and changing Markdown slides with independent decks', async () => {
  function Count() {
    const { totalSlides } = usePresentation()
    return <span data-testid="slide-count">{totalSlides}</span>
  }
  function Deck() {
    const [more, setMore] = useState(false)
    return (
      <>
        <Presentation plugins={[Markdown]}>
          <Slide>
            <button onClick={() => setMore(!more)}>Update</button>
            <Count />
            <Fragment>JSX fragment</Fragment>
          </Slide>
          <MarkdownSlides
            source={more ? '# First\n\n---\n\n# Added' : '# First'}
          />
        </Presentation>
        <Presentation plugins={[Markdown]}>
          <Slide markdown>{'# Other deck'}</Slide>
        </Presentation>
      </>
    )
  }
  render(
    <StrictMode>
      <Deck />
    </StrictMode>,
  )
  expect(
    await screen.findByText('First', { selector: 'h1' }),
  ).toBeInTheDocument()
  expect(
    await screen.findByRole('heading', { name: 'Other deck' }),
  ).toBeInTheDocument()
  expect(screen.getByText('JSX fragment')).toBeInTheDocument()
  fireEvent.click(screen.getByText('Update'))
  await waitFor(() =>
    expect(document.querySelectorAll('[data-ramis-slide]')).toHaveLength(4),
  )
  expect(within(document.body).getByText('Added')).toBeInTheDocument()
  await waitFor(() =>
    expect(screen.getByTestId('slide-count')).toHaveTextContent('3'),
  )
})

test('server and hydration initially agree', async () => {
  const deck = (
    <Presentation plugins={[Markdown]}>
      <MarkdownSlides source={'# Hello\n\n---\n\nSecond'} />
    </Presentation>
  )
  const container = document.createElement('div')
  document.body.append(container)
  container.innerHTML = renderToString(deck)
  expect(container.querySelectorAll('[data-ramis-slide]')).toHaveLength(2)
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  const view = render(deck, { container, hydrate: true })
  await waitFor(() =>
    expect(container.querySelector('h1')?.textContent).toBe('Hello'),
  )
  expect(errors).not.toHaveBeenCalled()
  view.unmount()
  container.remove()
})
