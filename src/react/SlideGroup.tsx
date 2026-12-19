import { useContext } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { AppearanceContext, resolveAppearance } from './appearance.js'
import type { PresentationTheme } from './appearance.js'

export interface SlideGroupProps extends PresentationTheme {
  children?: ReactNode
}

export function SlideGroup({
  children,
  ...theme
}: SlideGroupProps): ReactElement {
  const appearance = useContext(AppearanceContext)
  return (
    <AppearanceContext.Provider value={resolveAppearance(appearance, theme)}>
      {children}
    </AppearanceContext.Provider>
  )
}
