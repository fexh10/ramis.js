export interface Point {
  x: number
  y: number
}

export interface StrokeStyle {
  color: string
  // Width in thousandths of the slide height.
  thickness: number
}

export interface StrokePoint extends Point {
  start?: boolean
}

export interface StrokePath extends StrokeStyle {
  points: readonly StrokePoint[]
}

export interface Stroke extends StrokePath {
  tool: 'pen' | 'highlighter'
  opacity?: number
}

export function appendStrokePoint(points: StrokePoint[], point: StrokePoint) {
  const previous = points.at(-1)
  if (!point.start && previous?.x === point.x && previous.y === point.y)
    return false
  points.push(point)
  return true
}

export function toSlidePoint(
  x: number,
  y: number,
  bounds: Pick<DOMRectReadOnly, 'left' | 'top' | 'width' | 'height'>,
): Point {
  return {
    x: (x - bounds.left) / bounds.width,
    y: (y - bounds.top) / bounds.height,
  }
}

export function isOnSlide({ x, y }: Point) {
  return x >= 0 && x <= 1 && y >= 0 && y <= 1
}

export function clipToSlide(
  from: Point,
  to: Point,
): [Point, Point] | undefined {
  let start = 0
  let end = 1
  for (const axis of ['x', 'y'] as const) {
    const delta = to[axis] - from[axis]
    if (!delta) {
      if (from[axis] < 0 || from[axis] > 1) return
      continue
    }
    const first = -from[axis] / delta
    const last = (1 - from[axis]) / delta
    start = Math.max(start, Math.min(first, last))
    end = Math.min(end, Math.max(first, last))
    if (start > end) return
  }
  const at = (fraction: number) => ({
    x: from.x + (to.x - from.x) * fraction,
    y: from.y + (to.y - from.y) * fraction,
  })
  return [at(start), at(end)]
}

function distanceSquared(a: Point, b: Point) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2
}

function pointToSegment(point: Point, start: Point, end: Point) {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const length = dx * dx + dy * dy
  if (!length) return distanceSquared(point, start)
  const fraction = Math.max(
    0,
    Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / length),
  )
  return distanceSquared(point, {
    x: start.x + fraction * dx,
    y: start.y + fraction * dy,
  })
}

function segmentsCross(a: Point, b: Point, c: Point, d: Point) {
  const cross = (origin: Point, end: Point, point: Point) =>
    (end.x - origin.x) * (point.y - origin.y) -
    (end.y - origin.y) * (point.x - origin.x)
  return (
    cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0
  )
}

export function strokeHit(
  stroke: Stroke,
  from: Point,
  to: Point,
  eraserSize: number,
  aspect: number,
) {
  const scale = (point: Point) => ({ x: point.x * aspect, y: point.y })
  const a = scale(from)
  const b = scale(to)
  const radius = (eraserSize + stroke.thickness) / 2000
  const limit = radius * radius
  let previous = scale(stroke.points[0])
  if (pointToSegment(previous, a, b) <= limit) return true
  for (let index = 1; index < stroke.points.length; index++) {
    const current = scale(stroke.points[index])
    if (stroke.points[index].start) {
      if (pointToSegment(current, a, b) <= limit) return true
      previous = current
      continue
    }
    if (
      segmentsCross(a, b, previous, current) ||
      pointToSegment(current, a, b) <= limit ||
      pointToSegment(a, previous, current) <= limit ||
      pointToSegment(b, previous, current) <= limit
    )
      return true
    previous = current
  }
  return false
}
