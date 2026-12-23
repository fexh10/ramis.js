import { useContext } from 'react'
import type { RamisPlugin, RamisPluginInstance } from './core/plugins.js'
import { PluginInstancesContext } from './react/pluginContext.js'

export type {
  RamisPlugin,
  RamisPluginContext,
  RamisPluginError,
  RamisPluginInstance,
} from './core/plugins.js'

/** Read the initialized instance for this descriptor in the nearest deck. */
export function usePlugin<Instance extends RamisPluginInstance>(
  plugin: RamisPlugin<Instance>,
): Instance | undefined {
  return useContext(PluginInstancesContext)?.get(plugin) as Instance | undefined
}
