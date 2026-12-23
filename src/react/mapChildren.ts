import { Children, cloneElement, isValidElement } from 'react'
import type { ReactNode } from 'react'

/** Preserve explicit keys and array boundaries when transforming JSX content. */
export function mapChildren(
  children: ReactNode,
  transform: (child: ReactNode) => ReactNode,
): ReactNode {
  if (Array.isArray(children)) {
    return children.map((child: ReactNode, index) => {
      const result = mapChildren(child, transform)
      return typeof child === 'string' && isValidElement(result)
        ? cloneElement(result, { key: `ramis-text-${index}` })
        : result
    })
  }
  if (children && typeof children === 'object' && !isValidElement(children)) {
    if (Symbol.iterator in children)
      return mapChildren(Array.from(children), transform)
    return Children.map(children, transform)
  }
  return transform(children)
}
