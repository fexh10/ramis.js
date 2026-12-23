import { Code } from '../highlight/Code.js'
import { codeStyle } from './style.js'
import { createAutoThemeObserver } from './autoTheme.js'
import type { PresentationStyle } from '../react/appearance.js'
import { cloneElement, Fragment, isValidElement } from 'react'
import type { ReactNode } from 'react'
import hljs from 'highlight.js/lib/core'
import type { LanguageFn } from 'highlight.js'
import type {
  HighlightInstance,
  HighlightLanguage,
  HighlightOptions,
  HighlightTheme,
} from './types.js'
import type { RamisPluginContext } from '../core/plugins.js'
import { Presentation } from '../react/presentation/Presentation.js'
import { mapChildren } from '../react/mapChildren.js'

const languages: Record<
  HighlightLanguage,
  () => Promise<{ default: LanguageFn }>
> = {
  javascript: () => import('highlight.js/lib/languages/javascript'),
  typescript: () => import('highlight.js/lib/languages/typescript'),
  python: () => import('highlight.js/lib/languages/python'),
  java: () => import('highlight.js/lib/languages/java'),
  bash: () => import('highlight.js/lib/languages/bash'),
  json: () => import('highlight.js/lib/languages/json'),
  xml: () => import('highlight.js/lib/languages/xml'),
  css: () => import('highlight.js/lib/languages/css'),
  sql: () => import('highlight.js/lib/languages/sql'),
  rust: () => import('highlight.js/lib/languages/rust'),
  go: () => import('highlight.js/lib/languages/go'),
  c: () => import('highlight.js/lib/languages/c'),
  cpp: () => import('highlight.js/lib/languages/cpp'),
  csharp: () => import('highlight.js/lib/languages/csharp'),
  yaml: () => import('highlight.js/lib/languages/yaml'),
  plaintext: () => import('highlight.js/lib/languages/plaintext'),
}
const themes: Record<
  Exclude<HighlightTheme, 'auto'>,
  () => Promise<{ default: string }>
> = {
  github: () => import('highlight.js/styles/github.css?inline'),
  'github-dark': () => import('highlight.js/styles/github-dark.css?inline'),
  'atom-one-dark': () => import('highlight.js/styles/atom-one-dark.css?inline'),
  'atom-one-light': () =>
    import('highlight.js/styles/atom-one-light.css?inline'),
  monokai: () => import('highlight.js/styles/monokai.css?inline'),
  vs: () => import('highlight.js/styles/vs.css?inline'),
  vs2015: () => import('highlight.js/styles/vs2015.css?inline'),
}

// The supported upstream themes contain only ordinary rules; prefix every selector
// so two decks can use different themes without touching the application UI.
function scopedCss(css: string, theme: Exclude<HighlightTheme, 'auto'>) {
  const scope = `:where([data-ramis-code-theme="${theme}"])`
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/([^{}]+)\{([^{}]*)\}/g, (_, selectors: string, body: string) => {
      const scoped = selectors
        .split(',')
        .map((selector) => {
          const trimmed = selector.trim()
          // The theme's root colors belong to the container, including its padding.
          if (trimmed === '.hljs') return scope
          // Highlight.js ships its own block sizing; Ramis provides shared sizing below.
          if (trimmed === 'pre code.hljs' || trimmed === 'code.hljs') return ''
          return `${scope} ${trimmed}`
        })
        .filter(Boolean)
      return scoped.length ? `${scoped.join(',')} {${body}}` : ''
    })
}

export async function createHighlightInstance(
  options: HighlightOptions,
): Promise<HighlightInstance> {
  const theme = options.theme ?? 'auto'
  if (theme !== 'auto' && !Object.hasOwn(themes, theme))
    throw new Error(`Unknown highlight theme: ${theme}`)
  const selected = options.languages ?? [
    'javascript',
    'typescript',
    'python',
    'xml',
    'css',
    'json',
    'bash',
  ]
  const engine = hljs.newInstance()
  const selectedThemes =
    theme === 'auto' ? (['github', 'github-dark'] as const) : [theme]
  const [styles, definitions] = await Promise.all([
    Promise.all(
      selectedThemes.map(
        async (name) => [name, (await themes[name]()).default] as const,
      ),
    ),
    Promise.all(
      [...new Set(selected)].map(async (name) => {
        if (!Object.hasOwn(languages, name))
          throw new Error(`Unknown highlight language: ${name}`)
        return [name, (await languages[name]()).default] as const
      }),
    ),
  ])
  for (const [name, definition] of definitions)
    engine.registerLanguage(name, definition)
  const autoTheme = theme === 'auto' ? createAutoThemeObserver() : undefined
  let context: RamisPluginContext | undefined
  let style: HTMLStyleElement | undefined
  function renderCode(
    source: string,
    language?: string,
    lines?: readonly number[],
    lineNumbers = false,
  ): ReactNode {
    const html =
      language && engine.getLanguage(language)
        ? engine.highlight(source, { language, ignoreIllegals: true }).value
        : undefined
    // Parse Highlight.js output as inert HTML, then construct React elements from
    // text and span classes only. No generated HTML is inserted into the deck.
    const doc =
      html === undefined
        ? undefined
        : new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
    const split = (nodes: NodeListOf<ChildNode>): ReactNode[][] => {
      const result: ReactNode[][] = [[]]
      nodes.forEach((node) => {
        if (node.nodeType === 3) {
          const parts = (node.textContent ?? '').split('\n')
          result[result.length - 1].push(parts[0])
          for (const part of parts.slice(1)) result.push([part])
        } else if (node instanceof Element && node.tagName === 'SPAN') {
          const parts = split(node.childNodes)
          parts.forEach((part, index) => {
            if (index) result.push([])
            result[result.length - 1].push(
              <span
                key={result[result.length - 1].length}
                className={node.className}
              >
                {part}
              </span>,
            )
          })
        }
      })
      return result
    }
    const rows = doc
      ? split(doc.body.childNodes)
      : source.split('\n').map((line) => [line])
    if (!lineNumbers && !lines?.length)
      return rows.map((row, i) => (
        <Fragment key={i}>
          {i > 0 && '\n'}
          {row}
        </Fragment>
      ))
    return rows.map((row, i) => (
      <Fragment key={i}>
        <span
          className={[
            'ramis-code-line',
            lines?.includes(i + 1) && 'ramis-code-line-highlighted',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <span className="ramis-code-line-number" aria-hidden="true">
            {lineNumbers ? i + 1 : ''}
          </span>
          {row}
        </span>
        {i < rows.length - 1 ? '\n' : ''}
      </Fragment>
    ))
  }
  function renderChildren(
    children: ReactNode,
    autoTheme: 'github' | 'github-dark' = 'github',
  ): ReactNode {
    return mapChildren(children, (child) => {
      if (
        !isValidElement<{
          children?: ReactNode
          className?: string
          dangerouslySetInnerHTML?: unknown
          style?: PresentationStyle
        }>(child) ||
        child.type === Presentation ||
        child.type === Code
      )
        return child
      if (
        child.type === 'pre' &&
        isValidElement<{ children?: ReactNode; className?: string }>(
          child.props.children,
        ) &&
        child.props.children.type === 'code'
      ) {
        const code = child.props.children
        if (typeof code.props.children !== 'string') return child
        const language = /(?:^|\s)language-([^\s]+)/.exec(
          code.props.className ?? '',
        )?.[1]
        return cloneElement(
          child,
          {
            'data-ramis-code-theme': theme === 'auto' ? autoTheme : theme,
            style: codeStyle(options.fontSize, child.props.style),
          } as never,
          cloneElement(
            code,
            { className: `${code.props.className ?? ''} hljs`.trim() },
            renderCode(code.props.children, language),
          ),
        )
      }
      if (
        child.props.dangerouslySetInnerHTML ||
        child.props.children == null ||
        (typeof child.type === 'string' &&
          ['code', 'textarea', 'script', 'style', 'svg', 'math'].includes(
            child.type,
          ))
      )
        return child
      return cloneElement(
        child,
        undefined,
        renderChildren(child.props.children, autoTheme),
      )
    })
  }
  return {
    theme,
    fontSize: options.fontSize,
    observeTheme: autoTheme?.observe,
    renderChildren,
    renderCode,
    initialize(value) {
      context = value
      style = document.createElement('style')
      style.dataset.ramisHighlight = theme
      style.textContent =
        styles.map(([name, css]) => scopedCss(css, name)).join('\n') +
        `
:where([data-ramis-code-theme]) { box-sizing: border-box; width: 100%; min-width: 0; padding: 1em; border-radius: 0.5em; overflow: auto; text-align: left; font-family: monospace; font-size: var(--ramis-code-font-size, inherit); }
:where([data-ramis-code-theme] > code.hljs) { display: block; box-sizing: border-box; width: max-content; min-width: 100%; padding: 0; white-space: pre; background: transparent; font-family: inherit; font-size: inherit; }
:where([data-ramis-code-theme] .ramis-code-line) { display: inline-block; min-width: 100%; vertical-align: top; }
:where([data-ramis-code-theme] .ramis-code-line-highlighted) { background: rgba(128, 128, 128, .28); }
:where([data-ramis-code-theme] .ramis-code-line-number) { display: inline-block; min-width: 2em; margin-right: 1em; opacity: .6; text-align: right; user-select: none; }
:where([data-ramis-code-theme] .ramis-code-line-number:empty) { display: none; }`
      document.head.append(style)
    },
    refresh() {
      context?.invalidate()
    },
    dispose() {
      context = undefined
      autoTheme?.stop()
      style?.remove()
      style = undefined
    },
  }
}
