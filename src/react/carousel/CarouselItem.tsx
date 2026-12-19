import type { ReactElement, ReactNode } from 'react'
import type { PresentationStyle } from '../appearance.js'

export interface CarouselItemProps {
  children?: ReactNode
  caption?: ReactNode
  className?: string
  style?: PresentationStyle
}

export function CarouselItem({
  children,
  className,
  style,
}: CarouselItemProps): ReactElement {
  return (
    <div
      className={['ramis-carousel-item', className].filter(Boolean).join(' ')}
      style={style}
    >
      {children}
    </div>
  )
}
