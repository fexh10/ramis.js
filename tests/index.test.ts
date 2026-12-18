import { expect, test } from 'vitest'
import { presentationThemes, version } from '../src'

test('the public entry exposes a semantic version', () => {
  expect(version).toMatch(/^\d+\.\d+\.\d+(?:[-+].+)?$/)
})

test('the public entry exposes five immutable presentation palettes', () => {
  expect(Object.keys(presentationThemes)).toEqual([
    'default',
    'academic',
    'midnight',
    'editorial',
    'minimal',
  ])
  expect(
    Object.values(presentationThemes).map((theme) => [
      theme.background.color,
      theme.color,
      theme.accentColor,
      theme.highlightColor,
    ]),
  ).toEqual([
    ['#ffffff', '#182336', '#477fce', '#dc2626'],
    ['#f8fafc', '#1e293b', '#315e9d', '#2563eb'],
    ['#0f172a', '#f1f5f9', '#38bdf8', '#fbbf24'],
    ['#f5f0e7', '#292524', '#78716c', '#b45309'],
    ['#ffffff', '#171717', '#737373', '#525252'],
  ])
  expect(Object.isFrozen(presentationThemes)).toBe(true)
  for (const theme of Object.values(presentationThemes)) {
    expect(Object.isFrozen(theme)).toBe(true)
    expect(Object.isFrozen(theme.background)).toBe(true)
    expect(Object.isFrozen(theme.style)).toBe(true)
    expect(theme.style['--ramis-progress-color']).toBeUndefined()
    expect(
      Reflect.set(theme.style, '--ramis-slide-number-font-size', '0px'),
    ).toBe(false)
  }
})
