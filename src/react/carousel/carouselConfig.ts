import type { ReactNode } from 'react'
import type { PresentationStyle } from '../appearance.js'

export type ExpandedDimensions = {
  '--ramis-carousel-expanded-max-width'?: string
  '--ramis-carousel-expanded-max-height'?: string
}

export interface CarouselProps {
  children?: ReactNode
  variant?: 'overlay' | 'classic' | 'minimal'
  autoplay?: boolean
  interval?: number
  loop?: boolean
  arrows?: boolean
  dots?: boolean
  counter?: boolean
  playbackControls?: boolean
  expandable?: boolean
  draggable?: boolean
  className?: string
  style?: PresentationStyle & ExpandedDimensions
  'aria-label'?: string
}

const defaults = {
  overlay: { arrows: true, dots: false, counter: true, expandable: true },
  classic: { arrows: true, dots: true, counter: false, expandable: false },
  minimal: { arrows: false, dots: true, counter: false, expandable: false },
}
const defaultInterval = 5000

/** @internal */
export function getCarouselConfig({
  variant = 'classic',
  arrows = defaults[variant].arrows,
  dots = defaults[variant].dots,
  counter = defaults[variant].counter,
  expandable = defaults[variant].expandable,
  autoplay = true,
  interval = defaultInterval,
  loop = true,
  playbackControls = true,
  draggable = true,
  'aria-label': label = 'Carousel',
  children,
  className,
  style,
}: CarouselProps) {
  return {
    variant,
    arrows,
    dots,
    counter,
    expandable,
    autoplay,
    interval:
      Number.isFinite(interval) && interval >= 1 && interval <= 2_147_483_647
        ? Math.floor(interval)
        : defaultInterval,
    loop,
    playbackControls,
    draggable,
    label,
    children,
    className,
    style,
  }
}

/** @internal */
export type CarouselConfig = ReturnType<typeof getCarouselConfig>
