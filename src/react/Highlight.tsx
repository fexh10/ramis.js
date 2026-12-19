import type { ReactElement, ReactNode } from 'react'
import type { PresentationStyle } from './appearance.js'

export interface HighlightProps {
  children?: ReactNode
  className?: string
  style?: PresentationStyle
}

export function Highlight({
  children,
  className,
  style,
}: HighlightProps): ReactElement {
  return (
    <mark className={`ramis-highlight ${className ?? ''}`.trim()} style={style}>
      {children}
    </mark>
  )
}
