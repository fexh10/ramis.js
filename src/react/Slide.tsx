import type { ReactNode } from 'react'
import type { SlideMetadata } from '../core/presentation'

export interface SlideProps extends SlideMetadata {
  children?: ReactNode
  className?: string
}

export function Slide({ children, title, id, className }: SlideProps) {
  return (
    <section aria-label={title} id={id}>
      <div className={className}>{children}</div>
    </section>
  )
}
