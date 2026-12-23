import { splitSlides } from './separators.js'

interface SlideDraft {
  text: string
  explicit?: string
}
export interface IdentifiedSlide extends SlideDraft {
  key: number
}
export interface SlideSnapshot {
  source: string
  separator: string | undefined
  slides: IdentifiedSlide[]
  nextKey: number
}

function drafts(source: string, separator?: string): SlideDraft[] {
  const slides = splitSlides(source, separator).map((text) => {
    // Metadata is recognized only before slide content, never inside code.
    const match =
      /^((?:[ \t]*\r?\n)*) {0,3}<!--[ \t]*slide-id:[ \t]*([A-Za-z][A-Za-z0-9._-]*)[ \t]*-->(?:[ \t]*(?:\r?\n|$))/.exec(
        text,
      )
    return match
      ? { text: match[1] + text.slice(match[0].length), explicit: match[2] }
      : { text }
  })
  const counts = new Map<string, number>()
  for (const { explicit } of slides)
    if (explicit) counts.set(explicit, (counts.get(explicit) ?? 0) + 1)
  return slides.map((slide) =>
    slide.explicit && counts.get(slide.explicit) !== 1
      ? { text: slide.text }
      : slide,
  )
}

function compatible(a: SlideDraft, b: SlideDraft) {
  // An explicit ID denotes a different identity if it changes or disappears.
  return !a.explicit || a.explicit === b.explicit
}

function score(a: string, b: string): number {
  const words = (value: string) =>
    new Set(value.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [])
  const left = words(a),
    right = words(b)
  if (!left.size || !right.size) return 0
  let shared = 0
  for (const word of left) if (right.has(word)) shared++
  return (2 * shared) / (left.size + right.size)
}

/** Pure reconciliation: a snapshot is committed through React state, never mutated during render. */
export function reconcileSlides(
  previous: SlideSnapshot | undefined,
  source: string,
  separator?: string,
): SlideSnapshot {
  const incoming = drafts(source, separator)
  const old = previous?.slides ?? []
  const assigned = new Map<number, number>()
  const used = new Set<number>()
  const claim = (next: number, before: number) => {
    assigned.set(next, before)
    used.add(before)
  }
  // Explicit IDs match first, even when both position and content change.
  incoming.forEach((slide, i) => {
    if (!slide.explicit) return
    const before = old.findIndex((item) => item.explicit === slide.explicit)
    if (before >= 0) claim(i, before)
  })
  // Exact text is safe only when unique on both sides; duplicates are ambiguous.
  incoming.forEach((slide, i) => {
    if (assigned.has(i)) return
    const candidates = old
      .map((item, index) => ({ item, index }))
      .filter(
        ({ item, index }) =>
          !used.has(index) &&
          compatible(item, slide) &&
          item.text.trim() === slide.text.trim(),
      )
    const sameIncoming = incoming.filter(
      (item, index) =>
        !assigned.has(index) && item.text.trim() === slide.text.trim(),
    )
    if (candidates.length === 1 && sameIncoming.length === 1)
      claim(i, candidates[0].index)
  })
  // Preserve edited slides only for a clear, mutual best similarity match.
  const candidates = incoming.map((slide, i) =>
    old.map((item, j) =>
      assigned.has(i) || used.has(j) || !compatible(item, slide)
        ? 0
        : score(item.text, slide.text),
    ),
  )
  incoming.forEach((_, i) => {
    if (assigned.has(i)) return
    const row = candidates[i]
    const best = Math.max(0, ...row)
    if (best < 0.6 || row.filter((value) => value === best).length !== 1) return
    const j = row.indexOf(best)
    if (used.has(j)) return
    const column = candidates.map((values) => values[j])
    if (
      Math.max(...column) !== best ||
      column.filter((value) => value === best).length !== 1
    )
      return
    claim(i, j)
  })
  let nextKey = previous?.nextKey ?? 0
  const slides = incoming.map((slide, i) => ({
    ...slide,
    key: assigned.has(i) ? old[assigned.get(i)!].key : nextKey++,
  }))
  return { source, separator, slides, nextKey }
}
