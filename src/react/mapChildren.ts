import { Children, cloneElement, isValidElement } from 'react'
import type { ReactNode } from 'react'

/** Preserve explicit keys and array boundaries when transforming JSX content. */
export function mapChildren(
  children: ReactNode,
  transform: (child: ReactNode) => ReactNode,
  resolveDeferred = true,
): ReactNode {
  if (Array.isArray(children)) {
    const keys = new Set(
      children.map((child: ReactNode) =>
        isValidElement(child) ? child.key : null,
      ),
    )
    const mapped = children.map((child: ReactNode, index) => {
      const result = mapChildren(child, transform, resolveDeferred)
      if (!isValidElement(result) || result.key !== null) return result
      let key = `ramis-child-${index}`
      while (keys.has(key)) key += '-'
      return cloneElement(result, { key })
    })
    return mapped.every((child, index) => child === children[index])
      ? children
      : mapped
  }
  if (children && typeof children === 'object' && !isValidElement(children)) {
    if (Symbol.iterator in children)
      return mapChildren(Array.from(children), transform, resolveDeferred)
    if (resolveDeferred) return Children.map(children, transform)
  }
  return transform(children)
}

/** Give fallback JSX the same keys it will have after the plugins transform it. */
export function keyPluginChildren(children: ReactNode): ReactNode {
  return mapChildren(
    children,
    (child) => {
      if (!isValidElement<{ children?: ReactNode }>(child)) return child
      const original = child.props.children
      const keyed = keyPluginChildren(original)
      return keyed === original
        ? child
        : cloneElement(child, { children: keyed })
    },
    // Let React resolve deferred children during rendering.
    false,
  )
}
