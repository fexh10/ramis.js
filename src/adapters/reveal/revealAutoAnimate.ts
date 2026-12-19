export function scopeAutoAnimate(
  event: Event & { sheet?: HTMLStyleElement },
  viewport: HTMLElement | undefined,
) {
  if (!viewport || event.target !== viewport || !event.sheet) return
  // Reveal's unmatched targets share selectors across decks. Scope the
  // generated rules so simultaneous animations can use different timings.
  const scope =
    '[data-ramis-deck="' + viewport.getAttribute('data-ramis-deck') + '"]'
  for (const rule of event.sheet.sheet?.cssRules ?? []) {
    if (rule instanceof CSSStyleRule)
      rule.selectorText = ':where(' + scope + ') ' + rule.selectorText
  }
}
