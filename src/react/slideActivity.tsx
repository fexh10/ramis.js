import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'

export const PresentationReadyContext = createContext<boolean | null>(null)
export const ActiveSlideContext = createContext<{
  key: string
  fragmentRevision: number
} | null>(null)
export const SlideFragmentContext = createContext<number | null>(null)

export function SlideActivity({
  slideKey,
  children,
}: {
  slideKey: string
  children: ReactNode
}) {
  const active = useContext(ActiveSlideContext)
  // An inactive slide keeps the same value across fragment navigation.
  return (
    <SlideFragmentContext.Provider
      value={active?.key === slideKey ? active.fragmentRevision : null}
    >
      {children}
    </SlideFragmentContext.Provider>
  )
}
