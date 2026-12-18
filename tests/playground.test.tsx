// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { App } from '../playground/App'

afterEach(cleanup)

test('a React counter survives navigation and the hook returns to the start', async () => {
  render(<App />)
  expect(screen.queryByRole('banner')).not.toBeInTheDocument()
  const root = document.activeElement!
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  fireEvent.keyDown(root, { key: 'PageDown' })
  fireEvent.click(screen.getByRole('button', { name: 'Count · 0' }))
  fireEvent.keyDown(root, { key: 'End' })
  expect(
    screen.getByText(/13 \/ 13 · Presentation state · Embedded/),
  ).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Back to start' }))
  expect(screen.getByText('Ramis.js').closest('section')).toHaveClass('present')
  expect(screen.getByText('Count · 1')).toBeInTheDocument()
})

test('static, icon, full-card and text examples expose distinct actions', async () => {
  render(<App />)
  const root = document.activeElement!
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  fireEvent.click(screen.getByText('Order #42 has shipped.'))
  expect(screen.queryByRole('dialog')).toBeNull()
  const icon = screen.getByRole('button', { name: 'View request flow' })
  expect(icon).toHaveClass('ramis-info-trigger')
  expect(icon).toHaveAttribute('type', 'button')
  expect(icon.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  expect(icon.querySelector('svg')).toHaveClass('lucide-arrow-up-right')
  const custom = screen.getByRole('button', { name: 'Inspect API messages' })
  expect(custom.querySelector('svg')).toHaveClass('lucide-code-xml')
  const card = screen.getByRole('button', {
    name: /Inspect request and response/,
  })
  expect(card.querySelector('svg')).toHaveClass('lucide-arrow-up-right')
  expect(card.querySelectorAll('svg')).toHaveLength(1)
  expect(card.querySelector('button')).toBeNull()
  const text = screen.getByRole('button', { name: 'View the request diagram' })
  expect(text.querySelector('svg')).toBeNull()
  for (const trigger of [icon, card, custom, text]) {
    fireEvent.click(trigger)
    expect(screen.getByRole('dialog')).toHaveAccessibleName(
      trigger === card || trigger === custom ? 'Order lookup' : 'Request flow',
    )
    fireEvent.click(screen.getByLabelText('Close details'))
    expect(trigger).toHaveFocus()
  }
})
