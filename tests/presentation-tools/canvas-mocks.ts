import { vi } from 'vitest'

function contextMock() {
  const context = {
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(() => {
      opacities.push(context.globalAlpha)
      strokes.push({ color: context.strokeStyle, width: context.lineWidth })
    }),
    clearRect: vi.fn(),
    setTransform: vi.fn(),
    globalAlpha: 1,
    strokeStyle: '',
    lineWidth: 0,
  }
  const opacities: number[] = []
  const strokes: { color: string; width: number }[] = []
  return { context, opacities, strokes }
}

export function mockCanvas() {
  let scale = 1
  const contexts = new WeakMap<
    HTMLCanvasElement,
    ReturnType<typeof contextMock>
  >()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    function (this: HTMLCanvasElement) {
      const layer = contextMock()
      contexts.set(this, layer)
      return layer.context as unknown as CanvasRenderingContext2D
    },
  )
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      if (this.matches('.ramis-canvas,.ramis-annotation-surface'))
        return new DOMRect(100, 50, 800 * scale, 450 * scale)
      return new DOMRect(0, 0, 1000 * scale, 650 * scale)
    },
  )

  return {
    contexts,
    setScale(value: number) {
      scale = value
    },
  }
}
