import type useEmblaCarousel from 'embla-carousel-react'
import { useMemo } from 'react'

type CarouselPlugin = NonNullable<
  Parameters<typeof useEmblaCarousel>[1]
>[number]

export function useCarouselResize(isVisible: () => boolean): CarouselPlugin {
  return useMemo<CarouselPlugin>(() => {
    let observer: ResizeObserver | undefined
    return {
      name: 'ramisResize',
      options: {},
      init(api) {
        if (typeof ResizeObserver !== 'function') return
        const nodes = [api.containerNode(), ...api.slideNodes()]
        const widths = new Map(nodes.map((node) => [node, node.offsetWidth]))
        const current = new ResizeObserver((entries) => {
          if (observer !== current || !isVisible()) return
          const resized = entries.some(({ target }) => {
            const node = target as HTMLElement
            const width = widths.get(node)
            return width !== undefined && node.offsetWidth !== width
          })
          if (resized) {
            api.reInit()
            api.emit('resize')
          }
        })
        observer = current
        // Observe during activation so teardown can disconnect every target.
        nodes.forEach((node) => current.observe(node))
      },
      destroy() {
        observer?.disconnect()
        observer = undefined
      },
    }
  }, [isVisible])
}
