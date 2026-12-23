import { useEffect, useState } from 'react'
import { Fragment, Presentation, Slide } from '../src'
import { usePlugin } from '../src/plugins'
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
      <Presentation plugins={[DemoPlugin]} progress slideNumber="c/t">
        <DemoSlides />
      </Presentation>
    </main>
  )
}
