import type { RamisPluginContext } from '../src/plugins'

export function createDemoPlugin() {
  let context: RamisPluginContext | undefined
  return {
    message: 'Plugin loaded',
    initialize(next: RamisPluginContext) {
      context = next
    },
    refresh() {
      context?.invalidate()
    },
    dispose() {
      context = undefined
    },
  }
}
