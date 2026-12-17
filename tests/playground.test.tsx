// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { version } from '../package.json'
import { App } from '../playground/App'

test('the playground renders the package version inside the styled root', () => {
  render(<App />)
  const root = screen.getByRole('main')
  expect(root).toHaveClass('ramis-root', 'ramis:isolate')
  expect(root).toHaveTextContent(`v${version}`)
})
