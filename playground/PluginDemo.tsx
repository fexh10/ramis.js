import { useEffect, useState } from 'react'
import { Fragment, Presentation, Slide } from '../src'
import { Math, usePlugin } from '../src/plugins'
import type { RamisPlugin } from '../src/plugins'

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
      <Presentation plugins={[DemoPlugin, Math]} progress slideNumber="c/t">
        <DemoSlides />
      </Presentation>
    </main>
  )
}
