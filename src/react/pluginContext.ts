import { createContext } from 'react'
import type { RamisPlugin, RamisPluginInstance } from '../core/plugins'

export const PluginInstancesContext = createContext<
  ReadonlyMap<RamisPlugin, RamisPluginInstance> | undefined
>(undefined)

export const SlideContentPluginsContext = createContext(false)

export const MarkdownStatusContext = createContext<
  'pending' | 'unavailable' | 'ready'
>('unavailable')

export const AutoHighlightThemeContext = createContext<
  'github' | 'github-dark'
>('github')
