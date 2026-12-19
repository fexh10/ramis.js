import { useCallback, useState } from 'react'
import type { RefObject } from 'react'

export function useFullscreen(
  root: RefObject<HTMLDivElement | null>,
  viewport: RefObject<HTMLDivElement | null>,
) {
  const [fullscreen, setFullscreen] = useState({
    active: false,
    navigation: false,
    tools: false,
  })
  const registerFullscreen = useCallback(() => {
    const element = root.current!
    function fullscreenChanged() {
      const active = document.fullscreenElement === element
      if (
        (active &&
          !element.querySelector(':scope > .ramis-overlay:not([hidden])') &&
          !viewport.current?.contains(document.activeElement)) ||
        (!active &&
          element.hasAttribute('data-fullscreen') &&
          element.querySelector(':scope > [data-ramis-controls] :focus'))
      )
        element.focus({ preventScroll: true })
      setFullscreen((current) =>
        current.active === active
          ? current
          : { active, navigation: false, tools: false },
      )
    }
    document.addEventListener('fullscreenchange', fullscreenChanged)
    fullscreenChanged()
    return () =>
      document.removeEventListener('fullscreenchange', fullscreenChanged)
  }, [root, viewport])

  const toggleFullscreen = useCallback(async () => {
    const element = root.current
    if (!element) return
    try {
      if (document.fullscreenElement === element)
        await document.exitFullscreen?.()
      else if (!document.fullscreenElement) await element.requestFullscreen?.()
    } catch {
      // Browsers may deny fullscreen. Only fullscreenchange updates state.
    }
  }, [root])

  return { fullscreen, setFullscreen, registerFullscreen, toggleFullscreen }
}
