import { useIsomorphicLayoutEffect } from '../useIsomorphicLayoutEffect.js'
import { useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { usePresentationTools } from '../tools/context'
import type { useFullscreen } from './useFullscreen'

type Fullscreen = ReturnType<typeof useFullscreen>
export function usePresentationControls({
  root,
  toolsId,
  fullscreen,
  setFullscreen,
  toolState,
  toolsAvailable,
  showToolbar,
}: {
  root: RefObject<HTMLDivElement | null>
  toolsId: string
  fullscreen: Fullscreen['fullscreen']
  setFullscreen: Fullscreen['setFullscreen']
  toolState: ReturnType<typeof usePresentationTools>
  toolsAvailable: boolean
  showToolbar: boolean
}) {
  const focusTools = useRef(false)
  const [normalToolsOpened, setNormalToolsOpened] = useState(false)
  const isFullscreen = fullscreen.active
  const normalToolsVisible =
    !isFullscreen && toolsAvailable && toolState.normalExpanded
  const mainVisible = showToolbar && (!isFullscreen || fullscreen.navigation)
  const toolsVisible = isFullscreen
    ? toolsAvailable && fullscreen.tools
    : normalToolsVisible
  function restoreToolbarFocus() {
    if (
      !root.current
        ?.querySelector(':scope > .ramis-tools-panel')
        ?.contains(document.activeElement)
    )
      return
    const trigger = root.current?.querySelector<HTMLButtonElement>(
      ':scope > [data-ramis-controls]:not([aria-hidden="true"]) [aria-controls="' +
        toolsId +
        '"]',
    )
    const destination = trigger ?? root.current
    destination?.focus({ preventScroll: true })
  }

  function toggleTools(keyboard: boolean) {
    if (keyboard && !toolsVisible) focusTools.current = true
    if (toolsVisible) closeTools()
    else if (isFullscreen)
      setFullscreen((current) => ({ ...current, tools: true }))
    else {
      setNormalToolsOpened(true)
      toolState.setNormalExpanded(true)
    }
  }

  function closeTools() {
    restoreToolbarFocus()
    if (isFullscreen) setFullscreen((current) => ({ ...current, tools: false }))
    else toolState.setNormalExpanded(false)
  }

  function toggleNavigation() {
    if (
      mainVisible &&
      root.current?.querySelector(':scope > .ramis-toolbar :focus')
    )
      root.current.focus({ preventScroll: true })
    setFullscreen((current) => ({
      ...current,
      navigation: !current.navigation,
    }))
  }

  useIsomorphicLayoutEffect(() => {
    if (!toolsVisible || !focusTools.current) return
    focusTools.current = false
    root.current
      ?.querySelector<HTMLButtonElement>(
        ':scope > .ramis-tools-panel [aria-pressed="true"]',
      )
      ?.focus({ preventScroll: true })
  }, [toolsVisible, root])

  return {
    mainVisible,
    toolsVisible,
    normalToolsOpened,
    toggleTools,
    closeTools,
    toggleNavigation,
  }
}
