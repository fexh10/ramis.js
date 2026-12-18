import { createContext } from 'react'
import type { CSSProperties, RefObject } from 'react'

export type PresentationStyle = CSSProperties & {
  [property: `--${string}`]: string | number | undefined
}

export interface PresentationTheme {
  accentColor?: CSSProperties['color']
  highlightColor?: CSSProperties['color']
  color?: CSSProperties['color']
  fontFamily?: CSSProperties['fontFamily']
  style?: PresentationStyle
}

/** @internal */
export const AppearanceContext = createContext<{
  style?: PresentationStyle
  source?: RefObject<HTMLElement | null>
}>({})

/** @internal */
export function resolveAppearance(
  inherited: PresentationStyle | undefined,
  theme?: PresentationTheme,
): PresentationStyle | undefined {
  if (!theme) return inherited
  const { accentColor, highlightColor, color, fontFamily, style } = theme
  const overrides = Object.fromEntries(
    Object.entries(style ?? {}).filter(([, value]) => value !== undefined),
  )
  // Explicit CSS wins within this scope. A nearer scope wins for the same property.
  return {
    ...inherited,
    ...(accentColor !== undefined && { '--ramis-accent-color': accentColor }),
    ...(highlightColor !== undefined && {
      '--ramis-highlight-color': highlightColor,
    }),
    ...(color !== undefined && { color }),
    ...(fontFamily !== undefined && { fontFamily }),
    ...overrides,
  }
}
