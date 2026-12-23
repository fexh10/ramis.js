/** A light fallback for transparent or visually indeterminate backgrounds. */
export type AutoTheme = 'github' | 'github-dark'

type Color = [number, number, number, number]

function color(value: string): Color | undefined {
  if (value === 'transparent') return [0, 0, 0, 0]
  const match =
    /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(
      value,
    )
  if (!match) return undefined
  const alpha = match[4]?.endsWith('%')
    ? Number.parseFloat(match[4]) / 100
    : Number(match[4] ?? 1)
  return [Number(match[1]), Number(match[2]), Number(match[3]), alpha]
}

/** Resolve painted slide layers from foreground to background, over white. */
export function resolveAutoTheme(source: HTMLElement): AutoTheme {
  const slide = source.closest<HTMLElement>('section[data-ramis-slide]')
  const canvas = slide?.parentElement
  const viewport = canvas?.parentElement
  if (!slide || !canvas || !viewport) return 'github'
  const index = Array.from(canvas.children)
    .filter((element) => element.matches('section[data-ramis-slide]'))
    .indexOf(slide)
  const backgrounds = viewport.querySelector<HTMLElement>(
    ':scope > .backgrounds',
  )
  const native = backgrounds?.children[index] as HTMLElement | undefined
  const nativeContent = native?.querySelector<HTMLElement>(
    ':scope > .slide-background-content',
  )
  const layers = [source, slide, nativeContent, native, canvas, viewport]
  let opacity = 0
  let red = 0,
    green = 0,
    blue = 0
  for (const layer of layers) {
    if (!layer) continue
    const style = getComputedStyle(layer)
    if (
      layer === nativeContent &&
      style.opacity !== '' &&
      Number(style.opacity) === 0
    )
      continue
    if (style.backgroundImage && style.backgroundImage !== 'none')
      return 'github'
    if (
      layer === nativeContent &&
      (slide.hasAttribute('data-background-video') ||
        slide.hasAttribute('data-background-iframe'))
    )
      return 'github'
    const parsed = color(style.backgroundColor)
    if (!parsed) continue
    const [r, g, b, alpha] = parsed
    const contribution = (1 - opacity) * Math.max(0, Math.min(1, alpha))
    red += r * contribution
    green += g * contribution
    blue += b * contribution
    opacity += contribution
    if (opacity >= 0.999) break
  }
  const linear = (channel: number) => {
    const normalized = (channel + (1 - opacity) * 255) / 255
    return normalized <= 0.04045
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4
  }
  const luminance =
    0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
  return luminance < 0.179 ? 'github-dark' : 'github'
}

export function observeAutoTheme(
  source: HTMLElement,
  update: (theme: AutoTheme) => void,
) {
  const root = source.closest<HTMLElement>('.ramis-root')
  let active = true
  let queued = false
  const refresh = () => {
    if (queued || !active) return
    queued = true
    queueMicrotask(() => {
      queued = false
      if (active) update(resolveAutoTheme(source))
    })
  }
  const observer = new MutationObserver(refresh)
  if (root)
    observer.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
    })
  for (
    let ancestor = root?.parentElement;
    ancestor;
    ancestor = ancestor.parentElement
  )
    observer.observe(ancestor, { attributes: true })
  observer.observe(document.head, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['media', 'href', 'disabled', 'class'],
  })
  const colorScheme = window.matchMedia?.('(prefers-color-scheme: dark)')
  colorScheme?.addEventListener?.('change', refresh)
  document.head.addEventListener('load', refresh, true)
  window.addEventListener('resize', refresh)
  root?.addEventListener('transitionend', refresh)
  root?.addEventListener('animationend', refresh)
  refresh()
  return () => {
    active = false
    observer.disconnect()
    colorScheme?.removeEventListener?.('change', refresh)
    document.head.removeEventListener('load', refresh, true)
    window.removeEventListener('resize', refresh)
    root?.removeEventListener('transitionend', refresh)
    root?.removeEventListener('animationend', refresh)
  }
}
