// Some native effects start visible or hide their content after a step.
export const hiddenFragment = [
  '.fragment.fade-out.visible',
  '.fragment:is(.current-visible, .fade-in-then-out):not(.current-fragment)',
  '.fragment:not(.visible, .custom, .grow, .shrink, .strike, .fade-out, .semi-fade-out, .highlight, .highlight-current, .highlight-red, .highlight-green, .highlight-blue, .highlight-current-red, .highlight-current-green, .highlight-current-blue)',
].join(',')

export function isAvailable(
  element: Element,
  concealedParent?: HTMLElement,
  inertBackground?: ReadonlySet<Element> | null,
) {
  if (!element.isConnected || element.matches(':disabled,input[type="hidden"]'))
    return false
  const slide = element.closest('.ramis-canvas > section[data-ramis-slide]')
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (node === concealedParent) continue
    if (
      node.matches('[hidden],[aria-hidden="true"]') ||
      (node.hasAttribute('inert') && !inertBackground?.has(node)) ||
      (slide?.contains(node) && node.matches(hiddenFragment))
    )
      return false
    const { display, visibility } = getComputedStyle(node)
    if (
      display === 'none' ||
      (node === element &&
        (visibility === 'hidden' || visibility === 'collapse'))
    )
      return false
  }
  return true
}
