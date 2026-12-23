import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { LayoutDemo } from './LayoutDemo'
import { StylingDemo } from './StylingDemo'
import '../src/styles/index.css'
import './playground.css'

const PluginDemo = lazy(() =>
  import('./PluginDemo').then(({ PluginDemo }) => ({ default: PluginDemo })),
)

const search = new URLSearchParams(window.location.search)
const layout = search.get('layout')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {search.has('plugins') ? (
      <Suspense fallback="Loading playground…">
        <PluginDemo />
      </Suspense>
    ) : search.has('styling') ? (
      <StylingDemo />
    ) : layout === null ? (
      <App />
    ) : (
      <LayoutDemo fullPage={layout === 'full-page'} />
    )}
  </StrictMode>,
)
