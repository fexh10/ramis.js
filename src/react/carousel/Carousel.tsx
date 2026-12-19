import type { ReactElement } from 'react'
import { useContext, useRef } from 'react'
import { OverlayContext, useOverlayState } from '../overlay.js'
import { CarouselRoot } from './CarouselRoot.js'
import type { CarouselProps } from './carouselConfig.js'

export type { CarouselProps } from './carouselConfig.js'

export function Carousel(props: CarouselProps): ReactElement {
  const overlay = useContext(OverlayContext)
  return overlay ? (
    <CarouselRoot {...props} />
  ) : (
    <StandaloneCarousel {...props} />
  )
}

function StandaloneCarousel(props: CarouselProps) {
  const root = useRef<HTMLDivElement>(null)
  const overlay = useOverlayState(root, undefined, false)
  return (
    <div ref={root} className="ramis-carousel-standalone" tabIndex={-1}>
      <OverlayContext.Provider value={overlay}>
        <CarouselRoot {...props} />
      </OverlayContext.Provider>
    </div>
  )
}
