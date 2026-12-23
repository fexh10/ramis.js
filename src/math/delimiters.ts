export type MathPart =
  | { type: 'text'; value: string }
  | { type: 'math'; value: string; display: boolean; source: string }

/** Split a text node without crossing element boundaries. */
export function splitMath(input: string): MathPart[] {
  const parts: MathPart[] = []
  let start = 0
  let i = 0
  const escaped = (position: number) => {
    let count = 0
    for (let j = position - 1; j >= 0 && input[j] === '\\'; j--) count++
    return count % 2 === 1
  }
  while (i < input.length) {
    if (escaped(i)) {
      i++
      continue
    }
    let open = ''
    let close = ''
    let display = false
    if (input.startsWith('$$', i)) {
      open = close = '$$'
      display = true
    } else if (input.startsWith('\\[', i)) {
      open = '\\['
      close = '\\]'
      display = true
    } else if (input.startsWith('\\(', i)) {
      open = '\\('
      close = '\\)'
    } else if (
      input[i] === '$' &&
      !/\s/.test(input[i + 1] ?? ' ') &&
      !/^\d+(?:[.,]\d+)*(?=\s|$|[.,!?;:])/.test(input.slice(i + 1))
    ) {
      open = close = '$'
    }
    if (!open) {
      i++
      continue
    }
    let end = i + open.length
    while (end < input.length) {
      if (
        input.startsWith(close, end) &&
        !escaped(end) &&
        !(
          close === '$' &&
          (input[end + 1] === '$' || /\s/.test(input[end - 1] ?? ' '))
        )
      )
        break
      end++
    }
    if (end === input.length || end === i + open.length) {
      i += open.length
      continue
    }
    if (i > start) parts.push({ type: 'text', value: input.slice(start, i) })
    const finish = end + close.length
    parts.push({
      type: 'math',
      value: input.slice(i + open.length, end),
      display,
      source: input.slice(i, finish),
    })
    start = finish
    i = finish
  }
  if (start < input.length)
    parts.push({ type: 'text', value: input.slice(start) })
  return parts
}
