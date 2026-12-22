import { createContext } from 'react'
import type { CSSProperties, RefObject } from 'react'
import type { SlideBackground } from '../core/background.js'
import type { PresentationTypography, SlideDefaults } from './slideStyling.js'

export type PresentationStyle = CSSProperties & {
  [property: `--${string}`]: string | number | undefined
}

export interface PresentationTheme {
  accentColor?: CSSProperties['color']
  highlightColor?: CSSProperties['color']
  color?: CSSProperties['color']
  fontFamily?: CSSProperties['fontFamily']
  style?: PresentationStyle
  background?: SlideBackground | null
}

interface Appearance {
  style?: PresentationStyle
  themeStyle?: PresentationStyle
  background?: SlideBackground | null
  solidBackground?: string
  source?: RefObject<HTMLElement | null>
  slideDefaults?: SlideDefaults
  typography?: PresentationTypography
}

/** @internal */
export const AppearanceContext = createContext<Appearance>({})

/** @internal */
export function resolveAppearance(
  inherited: Appearance,
  theme?: PresentationTheme,
): Appearance {
  if (!theme) return inherited
  const { accentColor, highlightColor, color, fontFamily, style, background } =
    theme
  const overrides = Object.fromEntries(
    Object.entries(style ?? {}).filter(([, value]) => value !== undefined),
  )
  // Explicit CSS wins within this scope. A nearer scope wins for the same property.
  return {
    ...inherited,
    background: background === undefined ? inherited.background : background,
    solidBackground: background?.color ?? inherited.solidBackground,
    style: {
      ...inherited.style,
      ...(accentColor !== undefined && { '--ramis-accent-color': accentColor }),
      ...(highlightColor !== undefined && {
        '--ramis-highlight-color': highlightColor,
      }),
      ...(color !== undefined && { color }),
      ...(fontFamily !== undefined && { fontFamily }),
      ...overrides,
    },
  }
}
