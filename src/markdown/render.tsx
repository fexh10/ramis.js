import { createElement, Fragment } from 'react'
import type { ReactNode } from 'react'
import { Marked } from 'marked'
import type { Token, Tokens } from 'marked'
import { decodeHTML } from 'entities'
import { splitMath } from '../math/delimiters.js'
import type { MathInstance } from '../math/types.js'
import type { MarkdownInstance } from './types.js'
import type { RamisPluginContext } from '../core/plugins.js'

function firstMath(src: string) {
  const parts = splitMath(src)
  const index = parts.findIndex((part) => part.type === 'math')
  if (index < 0) return undefined
  return { offset: index === 0 ? 0 : parts[0].value.length, part: parts[index] }
}

const marked = new Marked({
  extensions: [
    {
      name: 'ramisMathBlock',
      level: 'block',
      tokenizer(src) {
        const found = firstMath(src)
        if (
          found?.offset === 0 &&
          found.part.type === 'math' &&
          found.part.display
        )
          return { type: 'ramisMathBlock', raw: found.part.source }
      },
    },
    {
      name: 'ramisMath',
      level: 'inline',
      start(src) {
        return firstMath(src)?.offset
      },
      tokenizer(src) {
        const found = firstMath(src)
        if (found?.offset === 0 && found.part.type === 'math')
          return { type: 'ramisMath', raw: found.part.source }
      },
    },
  ],
})

function safeUrl(value: string, image = false): string | undefined {
  const decoded = decodeHTML(value).trim()
  if (
    [...decoded].some(
      (char) =>
        char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127 || char === '\\',
    )
  )
    return undefined
  const scheme = /^([a-z][a-z\d+.-]*):/i.exec(decoded)?.[1]?.toLowerCase()
  if (
    scheme &&
    !(image ? ['http', 'https'] : ['http', 'https', 'mailto', 'tel']).includes(
      scheme,
    )
  )
    return undefined
  return decoded
}

function renderTokens(tokens: Token[], math?: MathInstance): ReactNode[] {
  return tokens.map((token, key) => {
    const inline = (children: Token[] | undefined) =>
      renderTokens(children ?? [], math)
    switch (token.type) {
      case 'ramisMath':
      case 'ramisMathBlock':
        return (
          <Fragment key={key}>
            {math ? math.renderChildren(token.raw) : token.raw}
          </Fragment>
        )
      case 'space':
      case 'def':
        return null
      case 'heading':
        return createElement(`h${token.depth}`, { key }, inline(token.tokens))
      case 'paragraph':
        return <p key={key}>{inline(token.tokens)}</p>
      case 'text':
        return (
          <Fragment key={key}>
            {token.tokens ? inline(token.tokens) : decodeHTML(token.text)}
          </Fragment>
        )
      case 'escape':
        return <Fragment key={key}>{decodeHTML(token.text)}</Fragment>
      case 'strong':
        return <strong key={key}>{inline(token.tokens)}</strong>
      case 'em':
        return <em key={key}>{inline(token.tokens)}</em>
      case 'del':
        return <del key={key}>{inline(token.tokens)}</del>
      case 'codespan':
        return <code key={key}>{token.text}</code>
      case 'code':
        return (
          <pre key={key}>
            <code
              className={
                token.lang
                  ? `language-${token.lang.split(/\s+/)[0]}`
                  : undefined
              }
            >
              {token.text}
            </code>
          </pre>
        )
      case 'br':
        return <br key={key} />
      case 'hr':
        return <hr key={key} />
      case 'blockquote':
        return <blockquote key={key}>{inline(token.tokens)}</blockquote>
      case 'html':
        return <Fragment key={key}>{token.raw}</Fragment>
      case 'link': {
        const href = safeUrl(token.href)
        return href ? (
          <a key={key} href={href} title={token.title ?? undefined}>
            {inline(token.tokens)}
          </a>
        ) : (
          <Fragment key={key}>{inline(token.tokens)}</Fragment>
        )
      }
      case 'image': {
        const src = safeUrl(token.href, true)
        return src ? (
          <img
            key={key}
            src={src}
            alt={decodeHTML(token.text)}
            title={token.title ?? undefined}
          />
        ) : (
          <Fragment key={key}>{decodeHTML(token.text)}</Fragment>
        )
      }
      case 'list': {
        const items = token.items.map(
          (item: Tokens.ListItem, index: number) => (
            <li key={index}>
              {item.task && (
                <input
                  type="checkbox"
                  checked={!!item.checked}
                  readOnly
                  disabled
                />
              )}
              {inline(item.tokens)}
            </li>
          ),
        )
        return token.ordered ? (
          <ol
            key={key}
            start={typeof token.start === 'number' ? token.start : undefined}
          >
            {items}
          </ol>
        ) : (
          <ul key={key}>{items}</ul>
        )
      }
      case 'table':
        return (
          <table key={key}>
            <thead>
              <tr>
                {token.header.map((cell: Tokens.TableCell, i: number) => (
                  <th key={i} style={{ textAlign: cell.align ?? undefined }}>
                    {inline(cell.tokens)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {token.rows.map((row: Tokens.TableCell[], i: number) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j} style={{ textAlign: cell.align ?? undefined }}>
                      {inline(cell.tokens)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )
      default:
        return <Fragment key={key}>{token.raw}</Fragment>
    }
  })
}

export function createMarkdownInstance(): MarkdownInstance {
  let context: RamisPluginContext | undefined
  return {
    initialize(value) {
      context = value
    },
    render(source, math) {
      return renderTokens(marked.lexer(source), math)
    },
    refresh() {
      context?.invalidate()
    },
    dispose() {
      context = undefined
    },
  }
}
