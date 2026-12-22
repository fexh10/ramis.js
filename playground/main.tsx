import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { LayoutDemo } from './LayoutDemo'
import { StylingDemo } from './StylingDemo'
import './playground.css'

const search = new URLSearchParams(window.location.search)
const layout = search.get('layout')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {search.has('styling') ? (
      <StylingDemo />
    ) : layout === null ? (
      <App />
    ) : (
      <LayoutDemo fullPage={layout === 'full-page'} />
    )}
  </StrictMode>,
)
