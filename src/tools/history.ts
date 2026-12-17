import type { Stroke } from './geometry'

export type AnnotationSlide = string | number

interface Snapshot {
  strokes: readonly Stroke[]
  canUndo: boolean
  canRedo: boolean
}

interface IndexedStroke {
  index: number
  stroke: Stroke
}

type Operation =
  { kind: 'draw'; stroke: Stroke } | { kind: 'erase'; strokes: IndexedStroke[] }

interface SlideHistory {
  snapshot: Snapshot
  undo: Operation[]
  redo: Operation[]
}

const empty: Snapshot = { strokes: [], canUndo: false, canRedo: false }

export class AnnotationHistory {
  private slides = new Map<AnnotationSlide, SlideHistory>()
  private listeners = new Set<() => void>()

  get(slide: AnnotationSlide): Snapshot {
    return this.slides.get(slide)?.snapshot ?? empty
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  draw(slide: AnnotationSlide, stroke: Stroke) {
    this.commit(slide, { kind: 'draw', stroke }, [
      ...this.get(slide).strokes,
      stroke,
    ])
  }

  erase(slide: AnnotationSlide, removed: ReadonlySet<Stroke>) {
    const strokes: IndexedStroke[] = []
    const remaining = this.get(slide).strokes.filter((stroke, index) => {
      if (!removed.has(stroke)) return true
      strokes.push({ index, stroke })
      return false
    })
    if (!strokes.length) return false
    this.commit(slide, { kind: 'erase', strokes }, remaining)
    return true
  }

  clear(slide: AnnotationSlide) {
    return this.erase(slide, new Set(this.get(slide).strokes))
  }

  undo(slide: AnnotationSlide) {
    const history = this.slides.get(slide)
    const operation = history?.undo.pop()
    if (!history || !operation) return false
    const { strokes } = history.snapshot
    let restored: readonly Stroke[]
    if (operation.kind === 'draw') restored = strokes.slice(0, -1)
    else {
      const removed = operation.strokes
      let index = 0
      restored = Array.from(
        { length: strokes.length + removed.length },
        (_, position) => {
          if (removed[index]?.index === position) return removed[index++].stroke
          return strokes[position - index]
        },
      )
    }
    history.redo.push(operation)
    this.publish(history, restored)
    return true
  }

  redo(slide: AnnotationSlide) {
    const history = this.slides.get(slide)
    const operation = history?.redo.pop()
    if (!history || !operation) return false
    const { strokes } = history.snapshot
    let cursor = 0
    const remaining =
      operation.kind === 'draw'
        ? [...strokes, operation.stroke]
        : strokes.filter((_, index) => {
            if (operation.strokes[cursor]?.index !== index) return true
            cursor++
            return false
          })
    history.undo.push(operation)
    this.publish(history, remaining)
    return true
  }

  private commit(
    slide: AnnotationSlide,
    operation: Operation,
    strokes: readonly Stroke[],
  ) {
    const history = this.slides.get(slide) ?? {
      snapshot: empty,
      undo: [],
      redo: [],
    }
    this.slides.set(slide, history)
    history.undo.push(operation)
    history.redo.length = 0
    this.publish(history, strokes)
  }

  private publish(history: SlideHistory, strokes: readonly Stroke[]) {
    history.snapshot = {
      strokes,
      canUndo: history.undo.length > 0,
      canRedo: history.redo.length > 0,
    }
    this.listeners.forEach((listener) => listener())
  }
}
