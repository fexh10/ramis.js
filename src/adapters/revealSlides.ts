import type { MountedSlide } from '../core/presentation'

export const slideRoot = 'section[data-ramis-slide]'

const backgroundAttributes = [
  'data-background',
  'data-background-color',
  'data-background-gradient',
  'data-background-image',
  'data-background-video',
  'data-background-video-loop',
  'data-background-video-muted',
  'data-background-iframe',
  'data-background-interactive',
  'data-background-size',
  'data-background-position',
  'data-background-repeat',
  'data-background-opacity',
  'data-background-transition',
  'data-preload',
]

export const slideAttributes = [
  ...backgroundAttributes,
  'id',
  'aria-label',
  'class',
  'data-ramis-fragment',
]

function fragmentClasses(className: string | null) {
  return (className ?? '')
    .split(/\s+/)
    .filter((name) => name && name !== 'visible' && name !== 'current-fragment')
}

function fragmentsChanged(record: MutationRecord, target: Element) {
  if (record.type === 'childList') {
    return [...record.addedNodes, ...record.removedNodes].some(
      (node) =>
        node instanceof Element &&
        (node.matches('.fragment') || node.querySelector('.fragment')),
    )
  }
  if (record.attributeName === 'data-ramis-fragment') return true
  if (record.attributeName !== 'class') return false
  const before = fragmentClasses(record.oldValue)
  const after = fragmentClasses(target.getAttribute('class'))
  // Reveal writes visibility classes itself on every navigation.
  return (
    (before.includes('fragment') || after.includes('fragment')) &&
    before.join(' ') !== after.join(' ')
  )
}

export function readSlideChanges(
  canvas: HTMLElement,
  records: MutationRecord[],
) {
  const fragmentSlides = new Set<HTMLElement>()
  let readSlides = false
  let backgroundsChanged = false
  for (const record of records) {
    const { target, type, attributeName, oldValue } = record
    if (target === canvas && type === 'childList') {
      readSlides = true
      continue
    }
    if (!(target instanceof Element)) continue
    const slide = target.closest<HTMLElement>(slideRoot)
    if (!slide || slide.parentElement !== canvas) continue
    if (
      slide === target &&
      (attributeName === 'id' || attributeName === 'aria-label')
    )
      readSlides = true
    if (
      slide === target &&
      attributeName &&
      backgroundAttributes.includes(attributeName) &&
      target.getAttribute(attributeName) !== oldValue
    )
      backgroundsChanged = true
    if (fragmentsChanged(record, target)) fragmentSlides.add(slide)
  }
  return { readSlides, backgroundsChanged, fragmentSlides }
}

export function retainedSlideIndex(
  slides: readonly MountedSlide[],
  previous: readonly MountedSlide[],
  active: HTMLElement | null | undefined,
) {
  const index = slides.findIndex(({ element }) => element === active)
  if (index >= 0) return index
  const id = previous.find(({ element }) => element === active)?.metadata.id
  if (!id || previous.filter(({ metadata }) => metadata.id === id).length !== 1)
    return -1
  const match = slides.filter(({ metadata }) => metadata.id === id)
  return match.length === 1 ? slides.indexOf(match[0]) : -1
}

export function scopeRevealViewport(viewport: HTMLElement) {
  const { querySelectorAll } = viewport
  viewport.querySelectorAll = (selector: string) => {
    // Reveal 6 searches the whole viewport for horizontal and vertical slides.
    // Ramis owns only marked, direct children of this viewport's canvas.
    if (
      selector.startsWith('.slides>section') ||
      selector.startsWith('.slides section')
    ) {
      const suffix = selector.slice('.slides>section'.length)
      selector = suffix.includes('>section')
        ? ':not(*)'
        : `:scope > .slides > ${slideRoot}${suffix}`
    }
    return querySelectorAll.call(viewport, selector)
  }
  return () => {
    delete (viewport as Partial<HTMLElement>).querySelectorAll
  }
}

export function scopeRevealSlide(slide: HTMLElement, querying: () => boolean) {
  const { querySelector, querySelectorAll } = slide
  // Reveal also probes each horizontal slide for bare `section` descendants.
  // Hide vertical stacks during native calls while preserving author DOM queries.
  slide.querySelector = (selector: string) =>
    querySelector.call(
      slide,
      selector === 'section' && querying() ? ':not(*)' : selector,
    )
  slide.querySelectorAll = (selector: string) =>
    querySelectorAll.call(
      slide,
      selector === 'section' && querying() ? ':not(*)' : selector,
    )
  return () => {
    delete (slide as Partial<HTMLElement>).querySelector
    delete (slide as Partial<HTMLElement>).querySelectorAll
  }
}
