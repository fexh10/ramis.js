import type {
  RamisPlugin,
  RamisPluginError,
  RamisPluginInstance,
} from './plugins'

export function startPlugins(
  plugins: readonly RamisPlugin[],
  invalidate: () => void,
  ready: (plugin: RamisPlugin, instance: RamisPluginInstance) => void,
  report: (failure: RamisPluginError) => void,
) {
  const cleanups = new Map<string, () => void>()
  for (const plugin of plugins) {
    const { id } = plugin
    if (cleanups.has(id)) {
      report({
        pluginId: id,
        phase: 'registration',
        error: new Error(`Duplicate plugin ID "${id}"`),
      })
      continue
    }

    const controller = new AbortController()
    const { signal } = controller
    let instance: RamisPluginInstance | undefined
    const stop = () => {
      controller.abort()
      const current = instance
      instance = undefined
      if (current) void dispose(current)
    }
    async function dispose(current: RamisPluginInstance) {
      try {
        await current.dispose?.()
      } catch (error) {
        report({ pluginId: id, phase: 'dispose', error })
      }
    }
    async function start() {
      let phase: 'load' | 'initialize' = 'load'
      try {
        const loaded = await plugin.load(signal)
        instance = loaded
        if (signal.aborted) {
          stop()
          return
        }

        phase = 'initialize'
        await loaded.initialize({
          signal,
          invalidate: () => {
            if (!signal.aborted) invalidate()
          },
        })
        if (!signal.aborted) ready(plugin, loaded)
      } catch (error) {
        if (signal.aborted) return
        stop()
        report({ pluginId: id, phase, error })
      }
    }
    cleanups.set(id, stop)
    void start()
  }
  return () => {
    for (const stop of cleanups.values()) stop()
    cleanups.clear()
  }
}
