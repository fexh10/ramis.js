/** Split standalone separator lines outside fenced and indented code blocks. */
export function splitSlides(source: string, separator = '---'): string[] {
  if (!separator || /[\r\n]/.test(separator)) return [source]
  const slides: string[] = []
  let lines: string[] = []
  let fence: { char: string; length: number; maxIndent: number } | undefined
  for (const line of source.split(/\r?\n/)) {
    const match =
      /^( {0,3}(?:(?:[-+*]|\d+[.)]) {1,4})?)(`{3,}|~{3,})(.*)$/.exec(line)
    const closing = /^( *)(`{3,}|~{3,})[ \t]*$/.exec(line)
    if (fence) {
      if (
        closing &&
        closing[1].length <= fence.maxIndent &&
        closing[2][0] === fence.char &&
        closing[2].length >= fence.length
      )
        fence = undefined
    } else if (match && (match[2][0] !== '`' || !match[3].includes('`'))) {
      fence = {
        char: match[2][0],
        length: match[2].length,
        maxIndent: match[1].trim() ? match[1].length + 3 : 3,
      }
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
