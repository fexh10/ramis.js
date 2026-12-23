import { useEffect, useState } from 'react'
import { Fragment, Presentation, Slide } from '../src'
import {
  Code,
  createHighlight,
  Markdown,
  MarkdownSlides,
  Math,
  usePlugin,
} from '../src/plugins'
import markdownDeck from './markdown-slides.md?raw'
import type { RamisPlugin } from '../src/plugins'

const Highlight = createHighlight({
  languages: ['typescript', 'python'],
})

const DemoPlugin = {
  id: 'playground-example',
  async load() {
    const { createDemoPlugin } = await import('./demoPlugin')
    return createDemoPlugin()
  },
} satisfies RamisPlugin

function DemoSlides() {
  const plugin = usePlugin(DemoPlugin)
  const [expanded, setExpanded] = useState(false)
  const [reordered, setReordered] = useState(false)
  const [darkCodeSlide, setDarkCodeSlide] = useState(false)

  useEffect(() => {
    plugin?.refresh()
  }, [plugin, expanded])

  return (
    <>
      <Slide title="Plugin lifecycle" align="left" padding={80} gap={24}>
        <h1>Plugin lifecycle</h1>
        <p>{plugin?.message ?? 'Loading plugin…'}</p>
        <button disabled={!plugin} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Remove plugin content' : 'Add plugin content'}
        </button>
        {expanded && <Fragment as="p">Plugin fragment</Fragment>}
        <button onClick={() => setReordered((value) => !value)}>
          {reordered ? 'Restore Markdown order' : 'Reorder Markdown slides'}
        </button>
      </Slide>
      <Slide
        title="Mathematics"
        align="left"
        padding={80}
        gap={16}
        style={{ color: '#f8fafc' }}
      >
        <h1>Modeling change</h1>
        The slope $m$ measures change per unit of $x$.
        <p>Inline alternatives: \(v = d/t\) and $E = mc^2$.</p>
        <p>{String.raw`$$f(x) = \frac{1}{\sqrt{2\pi}}e^{-x^2/2}$$`}</p>
        <p>{String.raw`\[ \int_0^1 x^2 \, dx = \frac{1}{3} \]`}</p>
        <p>A sample costs $5 and the larger one costs $10.</p>
      </Slide>
      <Slide
        markdown
        title="Markdown introduction"
        padding={80}
        style={{ color: '#f8fafc' }}
      >
        {String.raw`## A mixed presentation

Markdown slides sit alongside React components.

- **Readable** source
- Tables and links
- Math: \(v = d/t\)

$$E = mc^2$$`}
      </Slide>
      <Slide
        title="Automatic code themes"
        padding={80}
        gap={16}
        background={{ color: darkCodeSlide ? '#172033' : '#f5f7fb' }}
        style={{ color: darkCodeSlide ? '#fff' : '#172033' }}
      >
        <h1>Automatic code themes</h1>
        <button onClick={() => setDarkCodeSlide(!darkCodeSlide)}>
          Toggle slide background
        </button>
        <Code language="typescript">{`const colors = ['light', 'dark']
console.log(colors.join(' / '))`}</Code>
      </Slide>
      <Slide
        title="Dark code theme"
        padding={80}
        background={{ color: '#172033' }}
      >
        <h1>Dark slide</h1>
        <Code language="python">
          {'def greet(name):\n    return f"Hello, {name}"'}
        </Code>
      </Slide>
      <Slide title="Syntax highlighting" align="left" padding={80} gap={16}>
        <h1>Build a release summary</h1>
        <Code
          language="typescript"
          lineNumbers
          highlightLines={[4, 5]}
          fontSize={30}
        >{`type Release = { name: string; checks: boolean[] }

function isReady(release: Release): boolean {
  const allChecksPassed = release.checks.every(Boolean)
  return allChecksPassed && release.name.length > 0
}

console.log(isReady({ name: 'v1.0', checks: [true, true] }))`}</Code>
      </Slide>
      <Slide title="Scrollable code" align="left" padding={80} gap={16}>
        <h1>A narrower code block</h1>
        <Code
          language="typescript"
          width="65%"
          height={240}
          padding={24}
          borderRadius={16}
          fontSize={26}
          lineNumbers
          highlightLines={[2]}
        >{`const baseUrl = 'https://api.example.com'
const requestUrl = \`\${baseUrl}/projects/ramis/releases?include=contributors,checks,notes&sort=published_at&order=descending\`

console.log(requestUrl)`}</Code>
      </Slide>
      <Slide title="JSX code block" align="left" padding={80} gap={16}>
        <h1>Plain JSX</h1>
        <pre>
          <code className="language-typescript">{`const contributors = ['Ada', 'Grace', 'Linus']
const welcome = contributors.map((name) => {
  return \`Welcome to the project, \${name}!\`
})

console.log(welcome.join('\\n'))`}</code>
        </pre>
      </Slide>
      <Slide markdown title="Markdown code" padding={80}>
        {
          '## Markdown code\n\n```python\ndef summarize(values):\n    total = sum(values)\n    average = total / len(values) if values else 0\n    return {"total": total, "average": average}\n\nprint(summarize([3, 5, 8, 13]))\n```'
        }
      </Slide>
      <MarkdownSlides source={markdownDeck} />
      <MarkdownSlides
        source={
          reordered
            ? '<!-- slide-id: result -->\n## Updated result\n\nThe result can change and keep its identity.\n\n---\n\n## Next steps'
            : '## Next steps\n\n---\n\n<!-- slide-id: result -->\n## Initial result\n\nThe result can change and keep its identity.'
        }
      />
      {expanded && (
        <Slide title="Plugin slide">
          <h2>Plugin slide</h2>
        </Slide>
      )}
    </>
  )
}

export function PluginDemo() {
  return (
    <main>
      <Presentation
        plugins={[DemoPlugin, Markdown, Math, Highlight]}
        progress
        slideNumber="c/t"
        typography={{ color: '#f8fafc' }}
      >
        <DemoSlides />
      </Presentation>
    </main>
  )
}
