import { expect, test } from 'vitest'
import { version } from '../src'

test('the public entry exposes a semantic version', () => {
  expect(version).toMatch(/^\d+\.\d+\.\d+(?:[-+].+)?$/)
})
