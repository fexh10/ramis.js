import { afterEach, expect, test, vi } from 'vitest'
import { strokeHit, toSlidePoint } from '../src/tools/geometry'
import type { Stroke } from '../src/tools/geometry'
import { AnnotationHistory } from '../src/tools/history'
import { resolveToolOptions } from '../src/tools/config'
import { createLaser } from '../src/tools/laser'

const mark: Stroke = {
  tool: 'pen',
  color: '#253769',
  thickness: 4,
  points: [
    { x: 0.3, y: 0.55 },
    { x: 0.7, y: 0.55 },
  ],
}

test('slide points use scaled slide bounds and remain stable on resize', () => {
  const box = { left: 80, top: 100, width: 800, height: 450 }
  expect(toSlidePoint(280, 325, box)).toEqual({ x: 0.25, y: 0.5 })
  expect(
    toSlidePoint(540, 470, { left: 140, top: 20, width: 1600, height: 900 }),
  ).toEqual({ x: 0.25, y: 0.5 })
  expect(toSlidePoint(10, 200, box).x).toBeLessThan(0)
})

test('eraser hits crossing segments, taps and stroke width with the slide aspect ratio', () => {
  const aspect = 16 / 9
  expect(
    strokeHit(mark, { x: 0.5, y: 0.1 }, { x: 0.5, y: 0.9 }, 14, aspect),
  ).toBe(true)
  expect(
    strokeHit(mark, { x: 0.5, y: 0.558 }, { x: 0.5, y: 0.558 }, 14, aspect),
  ).toBe(true)
  expect(
    strokeHit(mark, { x: 0.5, y: 0.57 }, { x: 0.5, y: 0.57 }, 14, aspect),
  ).toBe(false)
  const dot = { ...mark, points: [mark.points[0]] }
  expect(
    strokeHit(dot, { x: 0.305, y: 0.55 }, { x: 0.305, y: 0.55 }, 10, aspect),
  ).toBe(false)
  expect(
    strokeHit(dot, { x: 0.305, y: 0.55 }, { x: 0.305, y: 0.55 }, 10, 1),
  ).toBe(true)
  const separated = {
    ...mark,
    points: [mark.points[0], { ...mark.points[1], start: true }],
  }
  expect(
    strokeHit(separated, { x: 0.5, y: 0.1 }, { x: 0.5, y: 0.9 }, 14, aspect),
  ).toBe(false)
})

test('history restores order after grouped erasing or clearing and branches only on the current slide', () => {
  const history = new AnnotationHistory()
  const highlight: Stroke = {
    ...mark,
    tool: 'highlighter',
    color: '#fdec63',
    thickness: 28,
  }
  const last = { ...mark, color: '#222' }
  const strokes = [mark, highlight, last]
  for (const stroke of strokes) history.draw('intro', stroke)
  history.draw(1, mark)
  history.undo(1)
  expect(history.erase('intro', new Set([mark, last]))).toBe(true)
  expect(history.get('intro').strokes).toEqual([highlight])
  history.undo('intro')
  expect(history.get('intro').strokes).toEqual(strokes)
  history.redo('intro')
  expect(history.get('intro').strokes).toEqual([highlight])
  history.clear('intro')
  expect(history.get('intro').strokes).toHaveLength(0)
  expect(history.clear('intro')).toBe(false)
  history.undo('intro')
  expect(history.get('intro').strokes).toEqual([highlight])
  history.draw('intro', mark)
  expect(history.redo('intro')).toBe(false)
  expect(history.redo(1)).toBe(true)
  expect(history.get(1).strokes).toEqual([mark])
  expect(new AnnotationHistory().get('intro').strokes).toHaveLength(0)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function canvasMock() {
  const canvas = { width: 0, height: 0 }
  const passes: {
    color: string
    width: number
    glow: string
    blur: number
    alpha: number
  }[] = []
  const composites: number[] = []
  const context = {
    canvas,
    globalAlpha: 1,
    lineWidth: 0,
    strokeStyle: '',
    shadowColor: '',
    shadowBlur: 0,
    save: vi.fn(),
    restore: vi.fn(() => {
      context.shadowColor = ''
      context.shadowBlur = 0
    }),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(() =>
      passes.push({
        color: context.strokeStyle,
        width: context.lineWidth,
        glow: context.shadowColor,
        blur: context.shadowBlur,
        alpha: context.globalAlpha,
      }),
    ),
    arc: vi.fn(),
    fill: vi.fn(),
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    drawImage: vi.fn(() => composites.push(context.globalAlpha)),
  }
  return {
    canvas: Object.assign(canvas, { getContext: () => context }),
    context,
    passes,
    composites,
  }
}

function laserHarness() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const callbacks = new Map<number, FrameRequestCallback>()
  let time = 0
  let counter = 0
  vi.spyOn(performance, 'now').mockImplementation(() => time)
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callbacks.set(++counter, callback)
    return counter
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => callbacks.delete(id))
  const tick = (timestamp: number) => {
    const elapsed = timestamp - time
    time = timestamp
    vi.advanceTimersByTime(elapsed)
    const frames = Array.from(callbacks.values())
    callbacks.clear()
    frames.forEach((frame) => frame(timestamp))
  }
  const { canvas, context, passes, composites } = canvasMock()
  const buffer = canvasMock()
  Object.assign(canvas, {
    ownerDocument: { createElement: () => buffer.canvas },
  })
  const laser = createLaser(canvas as unknown as HTMLCanvasElement)
  laser.resize({ width: 1000, height: 600, pixelRatio: 2 })
  return { laser, tick, passes, composites, context, callbacks, buffer }
}

test('tool defaults are predictable and invalid settings normalize to usable values', () => {
  const defaults = resolveToolOptions()
  expect(defaults).toEqual({
    laser: {
      color: '#ef4444',
      thickness: 10,
      lingerDuration: 1000,
      fadeDuration: 350,
    },
    pen: { color: '#183d9b', thickness: 5 },
    highlighter: { color: '#ffe14d', thickness: 28, opacity: 0.36 },
    eraserSize: 38,
  })
  expect(
    resolveToolOptions({
      laser: {
        color: 'junk',
        thickness: Infinity,
        fadeDuration: 0,
        lingerDuration: -20,
      },
      pen: { color: '#ABc', thickness: 0 },
      highlighter: { thickness: 16, opacity: 3 },
      eraser: { size: 900 },
    }),
  ).toEqual({
    laser: {
      color: '#ef4444',
      thickness: 10,
      lingerDuration: 0,
      fadeDuration: 0,
    },
    pen: { color: '#aabbcc', thickness: 1 },
    highlighter: { color: '#ffe14d', thickness: 16, opacity: 1 },
    eraserSize: 100,
  })
  expect(
    resolveToolOptions({
      laser: {
        color: '#A3F',
        thickness: 12,
        lingerDuration: 70,
        fadeDuration: 30,
      },
    }).laser,
  ).toEqual({
    color: '#aa33ff',
    thickness: 12,
    lingerDuration: 70,
    fadeDuration: 30,
  })
})

test('the full continuous laser path survives an extended gesture and lingers before fading', () => {
  const { laser, tick, passes, composites, context, callbacks, buffer } =
    laserHarness()
  laser.begin(resolveToolOptions().laser, { x: 0.4, y: 0.5 })
  laser.add({ x: 0.5, y: 0.6 })
  tick(0)
  expect(context.moveTo).toHaveBeenLastCalledWith(400, 300)
  expect(context.arc).not.toHaveBeenCalled()
  expect(context).toHaveProperty('lineCap', 'round')
  expect(context).toHaveProperty('lineJoin', 'round')
  expect(context.lineTo.mock.calls).toEqual([
    [500, 360],
    [500, 360],
    [500, 360],
  ])
  expect(passes.map(({ color }) => color)).toEqual([
    '#ef4444',
    '#ef4444',
    '#ffffff',
  ])
  expect(passes[0]).toMatchObject({ glow: '#ef4444', alpha: 0.3 })
  expect(passes[0].blur).toBeCloseTo(10.8)
  expect(passes[0].width).toBeCloseTo(8.4)
  expect(passes[1]).toMatchObject({ width: 6, glow: '', blur: 0, alpha: 1 })
  expect(passes[2].width).toBeCloseTo(1.68)
  expect(callbacks.size).toBe(0)
  tick(5000)
  laser.add({ x: 0.6, y: 0.4 })
  tick(5000)
  expect(context.lineTo.mock.calls.slice(-2)).toEqual([
    [500, 360],
    [600, 240],
  ])
  expect(composites).toHaveLength(0)
  laser.finish()
  tick(5000)
  expect(vi.getTimerCount()).toBe(1)
  tick(5999)
  expect(composites).toHaveLength(0)
  tick(6175)
  expect(composites).toEqual([0.5])
  expect(buffer.passes).toEqual(passes.slice(-3))
  expect(buffer.canvas.width).toBeLessThan(context.canvas.width)
  expect(buffer.canvas.height).toBeLessThan(context.canvas.height)
  const paints = passes.length
  tick(6350)
  expect(context.clearRect).toHaveBeenCalled()
  expect(passes).toHaveLength(paints)
  expect(composites).toHaveLength(1)
  expect(vi.getTimerCount()).toBe(0)
  expect(callbacks.size).toBe(0)
})

test('each released laser stroke uses its own clock and cancelling the active gesture leaves them intact', () => {
  const { laser, tick, passes, composites, buffer, callbacks } = laserHarness()
  const settings = {
    color: '#123456',
    thickness: 10,
    lingerDuration: 100,
    fadeDuration: 100,
  }
  laser.begin(settings, { x: 0, y: 0 })
  laser.add({ x: 0.3, y: 0.3 })
  laser.finish()
  tick(0)
  tick(80)
  laser.begin(settings, { x: 0.2, y: 0.5 })
  laser.add({ x: 0.4, y: 0.5 })
  laser.finish()
  tick(80)
  laser.begin(settings, { x: 0.4, y: 0.7 })
  laser.add({ x: 0.8, y: 0.7 })
  laser.cancelGesture()
  tick(125)
  expect(composites).toEqual([0.75])
  expect(buffer.passes.at(-2)).toMatchObject({
    color: '#123456',
    width: 6,
    alpha: 1,
  })
  expect(passes.at(-2)).toMatchObject({ color: '#123456', width: 6, alpha: 1 })
  const paints = passes.length
  tick(200)
  expect(composites).toEqual([0.75, 0.8])
  expect(passes).toHaveLength(paints)
  laser.clear()
  expect(callbacks.size).toBe(0)
  expect(vi.getTimerCount()).toBe(0)
})

test('a pale beam keeps its selected color in the glow and stroke with a thin contrast edge', () => {
  const { laser, tick, passes } = laserHarness()
  laser.begin(
    { ...resolveToolOptions().laser, color: '#ffff99', thickness: 10 },
    { x: 0.2, y: 0.3 },
  )
  laser.add({ x: 0.5, y: 0.3 })
  tick(0)
  expect(passes.map(({ color }) => color)).toEqual([
    '#ffff99',
    '#182336',
    '#ffff99',
    '#ffffff',
  ])
  expect(passes[0]).toMatchObject({ glow: '#ffff99', alpha: 0.3 })
  expect(passes[1].width).toBeGreaterThan(passes[2].width)
  expect(passes[3].width).toBeLessThan(passes[2].width)
})
