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
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  const root = document.activeElement!
  await waitFor(() => expect(root).toHaveAttribute('aria-busy', 'false'))
  fireEvent.keyDown(root, { key: 'ArrowRight' })
  fireEvent.keyDown(root, { key: 'PageDown' })
  fireEvent.click(screen.getByRole('button', { name: 'Count · 0' }))
  fireEvent.keyDown(root, { key: 'End' })
  expect(
    screen.getByText(/5 \/ 5 · Presentation state · Embedded/),
  ).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Back to start' }))
  expect(screen.getByText('Ramis.js').closest('section')).toHaveClass('present')
  expect(screen.getByText('Count · 1')).toBeInTheDocument()
})
