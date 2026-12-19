import { createElement } from 'react'
import type { ReactElement, ReactNode } from 'react'
import type { PresentationStyle } from './appearance.js'

export type FragmentEffect =
  | 'fade-in'
  | 'fade-out'
  | 'semi-fade-out'
  | 'fade-up'
  | 'fade-down'
  | 'fade-left'
  | 'fade-right'
  | 'fade-in-then-out'
  | 'fade-in-then-semi-out'
  | 'current-visible'
  | 'grow'
  | 'shrink'
  | 'strike'
  | 'zoom-in'
  | 'highlight'
  | 'highlight-current'
  | 'highlight-red'
  | 'highlight-green'
  | 'highlight-blue'
  | 'highlight-current-red'
  | 'highlight-current-green'
  | 'highlight-current-blue'

export interface FragmentProps {
  children?: ReactNode
  effect?: FragmentEffect
  index?: number
  as?: keyof HTMLElementTagNameMap
  className?: string
  style?: PresentationStyle
}

export function Fragment({
  children,
  effect,
  index,
  as = 'div',
  className,
  style,
}: FragmentProps): ReactElement {
  return createElement(
    as,
    {
      className: ['fragment', effect, className].filter(Boolean).join(' '),
      'data-ramis-fragment': index ?? '',
      'data-fragment-index': index,
      style,
    },
    children,
  )
}
