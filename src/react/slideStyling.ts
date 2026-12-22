import type { CSSProperties } from 'react'
import type { SlideBackground } from '../core/background.js'
import type { PresentationStyle } from './appearance.js'

export interface SlideDefaults {
  align?: 'left' | 'center' | 'right' | 'stretch'
  valign?:
    | 'top'
    | 'center'
    | 'bottom'
    | 'space-between'
    | 'space-around'
    | 'space-evenly'
  padding?: number | string
  gap?: number | string
  textAlign?: CSSProperties['textAlign']
  background?: SlideBackground | null
}

export type TypographyStyle = Pick<
  CSSProperties,
  'fontFamily' | 'fontSize' | 'fontWeight' | 'lineHeight' | 'color'
>

export interface TypographyElementStyle extends TypographyStyle {
  margin?: CSSProperties['margin']
  padding?: CSSProperties['padding']
}

const elements = [
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'ul',
  'ol',
  'li',
] as const

export type PresentationTypography = TypographyStyle & {
  [Element in (typeof elements)[number]]?: TypographyElementStyle | null
}

const properties = [
  ['fontFamily', 'font-family', false],
  ['fontSize', 'font-size', true],
  ['fontWeight', 'font-weight', false],
  ['lineHeight', 'line-height', false],
  ['color', 'color', false],
  ['margin', 'margin', true],
  ['padding', 'padding', true],
] as const

const cssWideKeywords = new Set([
  'inherit',
  'initial',
  'unset',
  'revert',
  'revert-layer',
])

/** @internal */
export function cssTokenValue(value: string | number, length = false) {
  // Preserve CSS-wide keywords for the destination property.
  if (typeof value === 'string')
    return cssWideKeywords.has(value.trim().toLowerCase())
      ? `var(--ramis-typography-keyword, ${value})`
      : value
  return length ? `${value}px` : value
}

/** @internal */
export function resolveTypography(
  defaults?: PresentationTypography,
  override?: PresentationTypography | null,
): PresentationStyle | undefined {
  if ((!defaults && !override) || override === null) return

  const variables: PresentationStyle = {}
  function apply(
    prefix: `--${string}`,
    inherited?: TypographyElementStyle | null,
    local?: TypographyElementStyle | null,
  ) {
    if (local === null || (!inherited && !local)) return
    for (const [prop, name, length] of properties) {
      const value = local?.[prop] ?? inherited?.[prop]
      if (value === undefined) continue
      variables[`${prefix}${name}`] = cssTokenValue(value, length)
    }
  }

  apply('--ramis-typography-', defaults, override)
  for (const element of elements)
    apply(
      `--ramis-typography-${element}-`,
      defaults?.[element],
      override?.[element],
    )
  if (Object.keys(variables).length) return variables
}
