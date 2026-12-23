import { useState } from 'react'
import type { ReactElement } from 'react'
import { Slide } from '../react/Slide.js'
import { reconcileSlides } from './identity.js'

export interface MarkdownSlidesProps {
  source: string
  /** A literal standalone line that separates slides. Defaults to `---`. */
  separator?: string
}

export function MarkdownSlides({
  source,
  separator,
}: MarkdownSlidesProps): ReactElement {
  const [snapshot, setSnapshot] = useState(() =>
    reconcileSlides(undefined, source, separator),
  )
  let current = snapshot
  if (snapshot.source !== source || snapshot.separator !== separator) {
    current = reconcileSlides(snapshot, source, separator)
    setSnapshot(current)
  }
  return (
    <>
      {current.slides.map(({ text, key }) => (
        <Slide key={key} markdown>
          {text}
        </Slide>
      ))}
    </>
  )
}
