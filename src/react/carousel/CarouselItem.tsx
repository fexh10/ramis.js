import type { CSSProperties, ReactNode } from 'react'

export interface CarouselItemProps {
  children?: ReactNode
  caption?: ReactNode
  className?: string
  style?: CSSProperties
}

export function CarouselItem({
  children,
  className,
  style,
}: CarouselItemProps) {
  return (
    <div
      className={['ramis-carousel-item', className].filter(Boolean).join(' ')}
      style={style}
    >
      {children}
    </div>
  )
}
