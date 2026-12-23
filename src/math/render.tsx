import { Code } from '../highlight/Code.js'
import { cloneElement, isValidElement } from 'react'
import type { ReactNode } from 'react'
import katex from 'katex'
import css from './katex.css?inline'
import { splitMath } from './delimiters.js'
import type { MathInstance, MathOptions } from './types.js'
import type { RamisPluginContext } from '../core/plugins.js'
import { Presentation } from '../react/presentation/Presentation.js'
import { mapChildren } from '../react/mapChildren.js'

let styleUsers = 0
let style: HTMLStyleElement | undefined

export function createMathInstance(options: MathOptions): MathInstance {
  let context: RamisPluginContext | undefined
  let acquired = false
  function render(children: ReactNode): ReactNode {
    return mapChildren(children, (child) => {
      if (typeof child === 'string') {
        const parts = splitMath(child)
        if (!parts.some((part) => part.type === 'math')) return child
        const rendered = parts.map((part, index) => {
          if (part.type === 'text') return part.value
          try {
            const html = katex.renderToString(part.value, {
              fleqn: options.fleqn,
              leqno: options.leqno,
              macros: Object.assign(Object.create(null), options.macros),
              displayMode: part.display,
              throwOnError: true,
              trust: false,
              maxSize: 50,
            })
            return (
              <span key={index} dangerouslySetInnerHTML={{ __html: html }} />
            )
          } catch {
            return part.source
          }
        })
        return <span>{rendered}</span>
      }
      if (
        !isValidElement<{
          children?: ReactNode
          dangerouslySetInnerHTML?: unknown
        }>(child)
      )
        return child
      if (child.type === Presentation || child.type === Code) return child
      if (
        typeof child.type === 'string' &&
        [
          'pre',
          'code',
          'textarea',
          'script',
          'style',
          'select',
          'svg',
          'math',
        ].includes(child.type)
      )
        return child
      if (child.props.dangerouslySetInnerHTML || child.props.children == null)
        return child
      return cloneElement(child, undefined, render(child.props.children))
    })
  }
  return {
    initialize(value) {
      context = value
      if (acquired) return
      if (!styleUsers) {
        style = document.createElement('style')
        style.dataset.ramisMath = ''
        style.textContent = css
        document.head.append(style)
      }
      styleUsers++
      acquired = true
      void document.fonts?.ready.then(() => {
        if (!value.signal.aborted) value.invalidate()
      })
    },
    renderChildren: render,
    refresh() {
      const current = context
      current?.invalidate()
      if (current)
        void document.fonts?.ready.then(() => {
          if (!current.signal.aborted) current.invalidate()
        })
    },
    dispose() {
      context = undefined
      if (acquired && --styleUsers === 0) {
        style?.remove()
        style = undefined
      }
      acquired = false
    },
  }
}
