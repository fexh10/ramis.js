import { act, screen, within } from '@testing-library/react'
import { expect, vi } from 'vitest'

export function gallery(name = 'Gallery') {
  return within(screen.getByRole('region', { name }))
}

export function button(name: string, scope = gallery()) {
  return scope.getByRole('button', { name })
}

export function active(index: number, scope = gallery()) {
  return scope.getByRole('group', { name: `${index} of 3` })
}

export function playing(value: boolean, scope = gallery(), hidden = false) {
  const control = scope.getByRole('button', {
    name: value ? 'Pause autoplay' : 'Play autoplay',
    hidden,
  })
  expect(control).toHaveAccessibleDescription(
    value ? 'Autoplay playing' : /^Autoplay paused/,
  )
  expect(control.querySelector('svg')).toHaveClass(
    value ? 'lucide-pause' : 'lucide-play',
  )
  return control
}

export const tick = (milliseconds: number) =>
  act(() => vi.advanceTimersByTime(milliseconds))
