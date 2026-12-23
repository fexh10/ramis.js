import type { CSSProperties, ReactNode } from 'react'
import type { RamisPluginInstance } from '../core/plugins.js'

export type HighlightLanguage =
  | 'javascript'
  | 'typescript'
  | 'python'
  | 'java'
  | 'bash'
  | 'json'
  | 'xml'
  | 'css'
  | 'sql'
  | 'rust'
  | 'go'
  | 'c'
  | 'cpp'
  | 'csharp'
  | 'yaml'
  | 'plaintext'
export type HighlightTheme =
  | 'auto'
  | 'github'
  | 'github-dark'
  | 'atom-one-dark'
  | 'atom-one-light'
  | 'monokai'
  | 'vs'
  | 'vs2015'
export interface HighlightOptions {
  /** Select a code theme, or use 'auto' (the default) for each slide. */
  theme?: HighlightTheme
  languages?: readonly HighlightLanguage[]
  /** Default code font size for this deck; inherits the surrounding slide when omitted. */
  fontSize?: CSSProperties['fontSize']
}
export interface HighlightInstance extends RamisPluginInstance {
  theme: HighlightTheme
  fontSize?: CSSProperties['fontSize']
  observeTheme?(
    source: HTMLElement,
    update: (theme: 'github' | 'github-dark') => void,
  ): () => void
  renderChildren(
    children: ReactNode,
    theme?: 'github' | 'github-dark',
  ): ReactNode
  renderCode(
    source: string,
    language?: string,
    lines?: readonly number[],
    lineNumbers?: boolean,
  ): ReactNode
  refresh(): void
}
