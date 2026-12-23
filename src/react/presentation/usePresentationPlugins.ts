import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { PresentationEngine } from '../../core/presentation'
import type {
  RamisPlugin,
  RamisPluginError,
  RamisPluginInstance,
} from '../../core/plugins'
import { useIsomorphicLayoutEffect } from '../useIsomorphicLayoutEffect'

export function usePresentationPlugins(
  plugins: readonly RamisPlugin[] | undefined,
  onPluginError: ((failure: RamisPluginError) => void) | undefined,
  engine: RefObject<PresentationEngine | null>,
  layoutAnnotations: RefObject<(() => void) | null>,
) {
  const [selected] = useState(() =>
    plugins?.length ? [...plugins] : undefined,
  )
  const [instances, setInstances] =
    useState<ReadonlyMap<RamisPlugin, RamisPluginInstance>>()
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set())
  const errorHandler = useRef(onPluginError)
  useIsomorphicLayoutEffect(() => {
    errorHandler.current = onPluginError
  }, [onPluginError])

  useEffect(() => {
    if (!selected) return
    let disposed = false
    let queued = false
    let dispose: (() => void) | undefined

    function report(failure: RamisPluginError) {
      if (
        !disposed &&
        (failure.phase === 'load' || failure.phase === 'initialize')
      )
        setFailed((current) => new Set(current).add(failure.pluginId))
      try {
        if (errorHandler.current) errorHandler.current(failure)
        else
          console.error(
            `Ramis.js plugin "${failure.pluginId}" failed during ${failure.phase}`,
            failure.error,
          )
      } catch (error) {
        console.error('Ramis.js onPluginError failed', error)
      }
    }

    function invalidate() {
      if (disposed || queued) return
      queued = true
      queueMicrotask(() => {
        queued = false
        if (disposed) return
        engine.current?.reconcileContent()
        layoutAnnotations.current?.()
      })
    }

    void import('../../core/pluginHost').then(
      ({ startPlugins }) => {
        if (disposed) return
        dispose = startPlugins(
          selected,
          invalidate,
          (plugin, instance) =>
            setInstances((current) => new Map(current).set(plugin, instance)),
          report,
        )
        if (disposed) dispose()
      },
      (error: unknown) => {
        if (!disposed)
          for (const { id } of selected)
            report({ pluginId: id, phase: 'load', error })
      },
    )
    return () => {
      disposed = true
      dispose?.()
    }
  }, [selected, engine, layoutAnnotations])

  const markdownStatus =
    instances &&
    [...instances.keys()].some((plugin) => plugin.id === 'markdown')
      ? 'ready'
      : selected?.some((plugin) => plugin.id === 'markdown') &&
          !failed.has('markdown')
        ? 'pending'
        : 'unavailable'
  const transformsSlideContent =
    selected?.some(({ id }) => id === 'math' || id === 'highlight') ?? false
  return { instances, markdownStatus, transformsSlideContent } as const
}
