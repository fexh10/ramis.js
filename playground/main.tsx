import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { LayoutDemo } from './LayoutDemo'
import './playground.css'

const layout = new URLSearchParams(window.location.search).get('layout')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {layout === null ? (
      <App />
    ) : (
      <LayoutDemo fullPage={layout === 'full-page'} />
    )}
  </StrictMode>,
)
