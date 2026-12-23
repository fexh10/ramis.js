import type { CSSProperties } from 'react'
import type { PresentationStyle } from '../react/appearance.js'
import { cssTokenValue } from '../react/slideStyling.js'

export function codeStyle(
  fontSize: CSSProperties['fontSize'],
  style?: PresentationStyle,
): PresentationStyle | undefined {
  if (fontSize === undefined) return style
  return { '--ramis-code-font-size': cssTokenValue(fontSize, true), ...style }
}
