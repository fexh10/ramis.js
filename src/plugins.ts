import { useContext } from 'react'
import type { RamisPlugin, RamisPluginInstance } from './core/plugins.js'
import { PluginInstancesContext } from './react/pluginContext.js'
import type { MathInstance, MathOptions } from './math/types.js'
import type { MarkdownInstance } from './markdown/types.js'
import type { HighlightInstance, HighlightOptions } from './highlight/types.js'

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

export type { MathOptions, MathInstance } from './math/types.js'

/** Create a deck-scoped math plugin with optional KaTeX settings. */
export function createMath(
  options: MathOptions = {},
): RamisPlugin<MathInstance> {
  return {
    id: 'math',
    async load(signal) {
      const { createMathInstance } = await import('./math/render.js')
      if (signal.aborted) throw signal.reason
      return createMathInstance(options)
    },
  }
}

/** KaTeX math rendering with default settings. */
export const Math = /*#__PURE__*/ createMath()

export { MarkdownSlides } from './markdown/MarkdownSlides.js'
export type { MarkdownSlidesProps } from './markdown/MarkdownSlides.js'
export type { MarkdownInstance } from './markdown/types.js'

/** Render Markdown in selected slides. */
export const Markdown: RamisPlugin<MarkdownInstance> = {
  id: 'markdown',
  async load(signal) {
    const { createMarkdownInstance } = await import('./markdown/render.js')
    if (signal.aborted) throw signal.reason
    return createMarkdownInstance()
  },
}

export { Code } from './highlight/Code.js'
export type { CodeProps } from './highlight/Code.js'
export type {
  HighlightOptions,
  HighlightInstance,
  HighlightLanguage,
  HighlightTheme,
} from './highlight/types.js'

/** Create a deck-scoped syntax highlighting plugin. */
export function createHighlight(
  options: HighlightOptions = {},
): RamisPlugin<HighlightInstance> {
  return {
    id: 'highlight',
    async load(signal) {
      const { createHighlightInstance } = await import('./highlight/render.js')
      if (signal.aborted) throw signal.reason
      return createHighlightInstance(options)
    },
  }
}

/** Syntax highlighting with the default languages and automatic theme. */
export const Highlight = /*#__PURE__*/ createHighlight()
