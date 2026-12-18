import { useContext } from 'react'
import type { ReactNode } from 'react'
import { AppearanceContext, resolveAppearance } from './appearance'
import type { PresentationTheme } from './appearance'

export interface SlideGroupProps extends PresentationTheme {
  children?: ReactNode
}

export function SlideGroup({ children, ...theme }: SlideGroupProps) {
  const appearance = useContext(AppearanceContext)
  return (
    <AppearanceContext.Provider value={resolveAppearance(appearance, theme)}>
      {children}
    </AppearanceContext.Provider>
  )
}
