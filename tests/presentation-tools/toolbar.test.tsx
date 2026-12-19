// @vitest-environment jsdom
import { act, fireEvent, render, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { RevealAdapter } from '../../src/adapters/RevealAdapter'
import { Deck } from './fixtures'
import {
  button,
  canvasOf,
  changeFullscreen,
  draw,
  key,
  ready,
  surfaceOf,
} from './helpers'
import { setupPresentationTools } from './setup'

const getCanvasMocks = setupPresentationTools()

test.each(['embedded', 'fullscreen'])(
  'tools visibility and settings leave the %s presentation layout alone',
  async (mode) => {
    const { contexts } = getCanvasMocks()
    const layout = vi.spyOn(RevealAdapter.prototype, 'layout')
    const { container } = render(<Deck />)
    const root = await ready(container)
    if (mode === 'fullscreen') {
      changeFullscreen(root)
      key(root, 'n')
    }
    const viewport = root.querySelector('.ramis-viewport')!
    const slide = viewport.querySelector('.ramis-canvas')!
    const slideStyle = slide.getAttribute('style')
    const surface = surfaceOf(root)
    const surfaceStyle = surface.getAttribute('style')
    key(root, 'p')
    draw(surface)
    const canvas = canvasOf(root)
    const laser = surface.querySelectorAll('canvas')[2]
    const { context } = contexts.get(canvas)!
    layout.mockClear()

    key(root, 't')
    const panel = within(root).getByRole('group', {
      name: 'Presentation tools',
    })
    expect(panel.parentElement).toBe(root)
    expect(button(root, 'Undo annotation')).toBeEnabled()
    fireEvent.click(button(root, 'Pen color preset: Red'))
    fireEvent.change(within(panel).getByLabelText('Pen thickness'), {
      target: { value: '10' },
    })
    fireEvent.click(button(root, 'Highlighter'))
    fireEvent.click(button(root, 'Eraser'))
    fireEvent.click(button(root, 'Laser pointer'))
    expect(context.moveTo).toHaveBeenLastCalledWith(200, 150)
    const redrawCount = context.clearRect.mock.calls.length

    fireEvent.click(button(root, 'Close presentation tools'))
    expect(panel).toHaveAttribute('data-exiting')
    expect(panel).toHaveAttribute('inert')
    expect(button(root, 'Toggle presentation tools')).toHaveFocus()
    fireEvent.click(button(root, 'Toggle presentation tools'))
    expect(panel).not.toHaveAttribute('inert')
    expect(button(root, 'Undo annotation')).toBeEnabled()
    expect(root.firstElementChild).toBe(viewport)
    expect(slide).toHaveAttribute('style', slideStyle)
    expect(surface).toHaveAttribute('style', surfaceStyle)
    expect(canvasOf(root)).toBe(canvas)
    expect(surfaceOf(root).querySelectorAll('canvas')[2]).toBe(laser)
    expect(context.clearRect).toHaveBeenCalledTimes(redrawCount)
    expect(layout).not.toHaveBeenCalled()
  },
)

test('tool defaults initialize independently and ordinary rerenders, navigation and fullscreen keep selected settings', async () => {
  const { contexts } = getCanvasMocks()
  const { container, rerender } = render(
    <Deck
      tools={{
        laser: {
          color: '#234',
          thickness: 7,
          lingerDuration: 120,
          fadeDuration: 160,
        },
        pen: { color: '#abcdef', thickness: 11 },
        highlighter: { color: '#fedcba', thickness: 16, opacity: 0.3 },
        eraser: { size: 20 },
      }}
    />,
  )
  const root = await ready(container)
  const surface = surfaceOf(root)
  const settings = within(root)
  key(root, 't')
  key(root, 'l')
  expect(settings.getByLabelText('Laser custom color')).toHaveValue('#223344')
  expect(settings.getByLabelText('Laser thickness')).toHaveValue('7')
  fireEvent.click(button(root, 'Laser color preset: White'))
  expect(button(root, 'Laser color preset: White')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(settings.getByLabelText('Laser custom color')).toHaveValue('#ffffff')
  fireEvent.change(settings.getByLabelText('Laser thickness'), {
    target: { value: '12' },
  })
  expect(settings.queryByLabelText('Laser trail')).toBeNull()
  key(root, 'p')
  expect(settings.getByLabelText('Pen custom color')).toHaveValue('#abcdef')
  expect(settings.getByLabelText('Pen thickness')).toHaveValue('11')
  key(root, 'h')
  expect(settings.getByLabelText('Highlighter custom color')).toHaveValue(
    '#fedcba',
  )
  expect(settings.getByLabelText('Highlighter thickness')).toHaveValue('16')
  draw(surface)
  expect(contexts.get(canvasOf(root))?.opacities.at(-1)).toBe(0.3)
  key(root, 'e')
  expect(settings.getByLabelText('Eraser size')).toHaveValue('20')
  rerender(
    <Deck
      tools={{
        laser: { color: '#123456' },
        pen: { thickness: 20 },
        highlighter: { opacity: 0.8 },
      }}
    />,
  )
  key(root, 'l')
  expect(settings.getByLabelText('Laser custom color')).toHaveValue('#ffffff')
  expect(settings.getByLabelText('Laser thickness')).toHaveValue('12')
  fireEvent.click(button(root, 'Next slide'))
  changeFullscreen(root)
  key(root, 't')
  expect(settings.getByLabelText('Laser custom color')).toHaveValue('#ffffff')
  expect(settings.getByLabelText('Laser thickness')).toHaveValue('12')
  changeFullscreen(null)
  expect(settings.getByLabelText('Laser custom color')).toHaveValue('#ffffff')
})

test('the labeled native color wheel tracks custom colors separately for each tool', async () => {
  const { container } = render(<Deck />)
  const root = await ready(container)
  key(root, 't')
  const colors = [
    ['l', 'Laser', 'Red', '#7428ac'],
    ['p', 'Pen', 'Blue', '#105c4a'],
    ['h', 'Highlighter', 'Yellow', '#ff52a0'],
  ] as const
  for (const [shortcut, name, preset, color] of colors) {
    act(() => root.focus())
    key(root, shortcut)
    const palette = within(root).getByRole('group', { name: name + ' colors' })
    const native = within(palette).getByLabelText<HTMLInputElement>(
      name + ' custom color',
    )
    const selectedPreset = button(palette, name + ' color preset: ' + preset)
    const wheel = native.labels![0]
    expect(native).toHaveAttribute('type', 'color')
    expect(wheel).toHaveAttribute('data-ramis-tooltip', 'Custom color')
    expect(wheel).toHaveClass('ramis-custom-color')
    expect(wheel).not.toHaveAttribute('data-selected')
    expect(selectedPreset).toHaveAttribute('aria-pressed', 'true')

    act(() => native.focus())
    expect(native).toHaveFocus()
    fireEvent.change(native, { target: { value: color } })
    expect(wheel).not.toHaveAttribute('style')
    expect(wheel).toHaveAttribute('data-selected')
    expect(wheel.querySelector('.ramis-custom-color-indicator')).toHaveStyle({
      backgroundColor: color,
    })
    expect(selectedPreset).toHaveAttribute('aria-pressed', 'false')
  }
  for (const [shortcut, name, preset, color] of colors) {
    act(() => root.focus())
    key(root, shortcut)
    const native = within(root).getByLabelText<HTMLInputElement>(
      name + ' custom color',
    )
    expect(native).toHaveValue(color)
    fireEvent.click(button(root, name + ' color preset: ' + preset))
    expect(native.labels![0]).not.toHaveAttribute('data-selected')
  }
})

test('disabled tools have no keyboard actions, toolbar button or canvas resources', async () => {
  const { container, rerender } = render(<Deck tools={{ enabled: false }} />)
  const root = await ready(container)
  for (const shortcut of ['p', 'l', 't', 'e', 'v', 'h'])
    expect(key(root, shortcut)).toBe(true)
  expect(within(root).queryByLabelText('Toggle presentation tools')).toBeNull()
  expect(surfaceOf(root)).toBeNull()
  expect(HTMLCanvasElement.prototype.getContext).not.toHaveBeenCalled()
  expect(button(root, 'Next slide')).toBeEnabled()
  rerender(<Deck />)
  key(root, 't')
  expect(button(root, 'Pointer')).toHaveAttribute('aria-pressed', 'true')
  rerender(<Deck tools={{ enabled: false }} />)
  expect(surfaceOf(root)).toBeNull()
  expect(within(root).queryByLabelText('Presentation tools')).toBeNull()
})
