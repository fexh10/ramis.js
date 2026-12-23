import { createContext } from 'react'
import type { RamisPlugin, RamisPluginInstance } from '../core/plugins'

export const PluginInstancesContext = createContext<
  ReadonlyMap<RamisPlugin, RamisPluginInstance> | undefined
>(undefined)
