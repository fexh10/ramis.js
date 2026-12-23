import type { RamisPluginInstance } from '../core/plugins.js'
import type { ReactNode } from 'react'

export interface MathOptions {
  /** Additional KaTeX macros, scoped to this deck. */
  macros?: Record<string, string>
  /** Render equations flush left. */
  fleqn?: boolean
  /** Place equation tags on the left. */
  leqno?: boolean
}

export interface MathInstance extends RamisPluginInstance {
  renderChildren(children: ReactNode): ReactNode
  refresh(): void
}
