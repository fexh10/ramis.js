import { vi } from 'vitest'

export function mockCarouselBrowser() {
  const intersections = new Map<Element, IntersectionObserverCallback>()
  const disconnect = vi.fn()
  let reducedMotion = false

  function intersect(node: Element, visible: boolean) {
    intersections.get(node)?.(
      [
        {
          target: node,
          isIntersecting: visible,
          intersectionRect: new DOMRect(0, 0, visible ? 300 : 0, 100),
        } as IntersectionObserverEntry,
      ],
      {} as IntersectionObserver,
    )
  }

  // Embla runs normally. Supply the layout metrics and observations jsdom lacks.
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private nodes = new Set<Element>()
      private callback: IntersectionObserverCallback
      constructor(callback: IntersectionObserverCallback) {
        this.callback = callback
      }
      observe(node: Element) {
        this.nodes.add(node)
        intersections.set(node, this.callback)
        if (node.matches('.ramis-carousel-viewport')) intersect(node, true)
      }
      disconnect() {
        disconnect()
        this.nodes.forEach((node) => intersections.delete(node))
      }
    },
  )
  vi.stubGlobal('matchMedia', (media: string) => ({
    ...new EventTarget(),
    matches: media.includes('reduce') && reducedMotion,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    media,
  }))
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(300)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100)
  vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(
    function (this: HTMLElement) {
      return this.parentElement
    },
  )
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(
    function (this: HTMLElement) {
      return this.matches('.ramis-carousel-slide')
        ? Array.from(this.parentElement!.children).indexOf(this) * 300
        : 0
    },
  )

  return {
    intersections,
    disconnect,
    intersect,
    setReducedMotion(value: boolean) {
      reducedMotion = value
    },
  }
}
