type MathExpression = {
  type: 'math'
  value: string
  display: boolean
  source: string
}

type MathPart = { type: 'text'; value: string } | MathExpression

function escaped(input: string, position: number) {
  let index = position
  while (index > 0 && input[index - 1] === '\\') index--
  return (position - index) % 2 === 1
}

const delimiters = {
  $: '$',
  $$: '$$',
  '\\(': '\\)',
  '\\[': '\\]',
} as const

/** Find complete formulas without repeatedly scanning for a missing closer. */
export function* mathExpressions(input: string, atStart = false) {
  const opening = /\$\$?|\\[[(]/g
  const currency = /\d+(?:[.,]\d+)*(?=\s|$|[.,!?;:])/y
  const exhausted = new Set<string>()
  let endOfLastExpression = 0
  for (const match of input.matchAll(opening)) {
    const offset = match.index
    if (atStart && offset !== 0) return
    const open = match[0] as keyof typeof delimiters
    const close = delimiters[open]
    const start = offset + open.length
    if (
      offset < endOfLastExpression ||
      escaped(input, offset) ||
      exhausted.has(close)
    )
      continue
    currency.lastIndex = start
    if (
      open === '$' &&
      (/\s/.test(input[start] ?? ' ') || currency.test(input))
    )
      continue

    let end = input.indexOf(close, start)
    while (
      end !== -1 &&
      (escaped(input, end) ||
        (close === '$' &&
          (input[end + 1] === '$' || /\s/.test(input[end - 1]))))
    )
      end = input.indexOf(close, end + 1)
    if (end === -1) {
      exhausted.add(close)
      continue
    }
    if (end === start) continue
    endOfLastExpression = end + close.length
    const part: MathExpression = {
      type: 'math',
      value: input.slice(start, end),
      display: open === '$$' || open === '\\[',
      source: input.slice(offset, endOfLastExpression),
    }
    yield { offset, part }
  }
}

/** Split a text node without crossing element boundaries. */
export function splitMath(input: string): MathPart[] {
  const parts: MathPart[] = []
  let start = 0
  for (const { offset, part } of mathExpressions(input)) {
    if (offset > start)
      parts.push({ type: 'text', value: input.slice(start, offset) })
    parts.push(part)
    start = offset + part.source.length
  }
  if (start < input.length)
    parts.push({ type: 'text', value: input.slice(start) })
  return parts
}
