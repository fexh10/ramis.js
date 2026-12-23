/** Split standalone separator lines outside fenced and indented code blocks. */
export function splitSlides(source: string, separator = '---'): string[] {
  if (!separator || /[\r\n]/.test(separator)) return [source]
  const slides: string[] = []
  let lines: string[] = []
  let fence: { char: string; length: number } | undefined
  for (const line of source.split(/\r?\n/)) {
    const match = /^(?: {0,3})(?:(?:[-+*]|\d+[.)]) +)?(`{3,}|~{3,})(.*)$/.exec(
      line,
    )
    const closing = /^ *(`{3,}|~{3,})\s*$/.exec(line)
    if (fence) {
      if (
        closing &&
        closing[1][0] === fence.char &&
        closing[1].length >= fence.length
      )
        fence = undefined
    } else if (match && (match[1][0] !== '`' || !match[2].includes('`'))) {
      fence = { char: match[1][0], length: match[1].length }
    } else if (/^ {0,3}\S/.test(line) && line.trim() === separator) {
      slides.push(lines.join('\n'))
      lines = []
      continue
    }
    lines.push(line)
  }
  slides.push(lines.join('\n'))
  return slides
}
