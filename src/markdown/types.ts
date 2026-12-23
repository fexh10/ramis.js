import type { ReactNode } from 'react'
import type { RamisPluginInstance } from '../core/plugins.js'
import type { MathInstance } from '../math/types.js'

export interface MarkdownInstance extends RamisPluginInstance {
  render(source: string, math?: MathInstance): ReactNode
  refresh(): void
}
