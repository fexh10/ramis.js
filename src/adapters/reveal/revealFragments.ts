import type { RevealApi } from 'reveal.js'

export function sortFragments(
  deck: RevealApi,
  slide: HTMLElement,
  nativeFragmentIndices: WeakMap<HTMLElement, string | null>,
) {
  for (const fragment of slide.querySelectorAll<HTMLElement>('.fragment')) {
    if (!nativeFragmentIndices.has(fragment))
      nativeFragmentIndices.set(
        fragment,
        fragment.getAttribute('data-fragment-index'),
      )
    const index =
      fragment.getAttribute('data-ramis-fragment') ??
      nativeFragmentIndices.get(fragment)
    // Reveal renumbers indices in place. Restore the authored input before sorting.
    if (index) fragment.setAttribute('data-fragment-index', index)
    else fragment.removeAttribute('data-fragment-index')
  }
  return deck.syncFragments(slide)
}
