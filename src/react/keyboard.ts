import type { KeyboardEvent } from 'react'
import type { PresentationState } from './context'
import type { PresentationTool } from '../tools/config'

interface ToolShortcuts {
  select(tool: PresentationTool): void
  toggle(): void
  undo(): boolean
  redo(): boolean
}

const toolKeys: Partial<Record<string, PresentationTool>> = {
  v: 'pointer',
  l: 'laser',
  p: 'pen',
  h: 'highlighter',
  e: 'eraser',
}

function handleToolKey(
  event: KeyboardEvent<HTMLElement>,
  tools: ToolShortcuts,
) {
  const { target, altKey, ctrlKey, metaKey, shiftKey, repeat } = event
  const interactive =
    target instanceof Element &&
    target.closest(
      'button,a[href],summary,[tabindex],[role="button"],[role="tab"],[role="slider"],[role="menuitem"]',
    )
  const carouselControl =
    interactive &&
    interactive.matches('.ramis-carousel,[data-ramis-carousel-control]')
  if (
    altKey ||
    (interactive &&
      !carouselControl &&
      interactive.closest('.ramis-viewport')?.closest('.ramis-root') ===
        event.currentTarget)
  )
    return false
  const key = event.key.toLowerCase()
  if (ctrlKey || metaKey)
    return key === 'z' && (shiftKey ? tools.redo() : tools.undo())
  if (key === 't' && !repeat) {
    tools.toggle()
    return true
  }
  const tool = Object.hasOwn(toolKeys, key) ? toolKeys[key] : undefined
  if (!tool) return false
  tools.select(tool)
  return true
}

export function handleKey(
  event: KeyboardEvent<HTMLElement>,
  state: PresentationState,
  shortcuts: {
    tools?: ToolShortcuts
    toggleNavigation?: () => void
    panel?: { selectTool?: (tool: 'pointer' | 'laser') => void }
  },
) {
  const { target, key, ctrlKey, metaKey, altKey, defaultPrevented } = event
  if (defaultPrevented || event.nativeEvent.isComposing) return
  if (
    target instanceof Element &&
    (target.closest('.ramis-root') !== event.currentTarget ||
      target.closest(
        'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]',
      ))
  )
    return

  const { tools, toggleNavigation, panel } = shortcuts
  if (!panel && tools && handleToolKey(event, tools)) {
    event.preventDefault()
    return
  }
  if (ctrlKey || metaKey || altKey) return

  if (key === 'f' || key === 'F') {
    if (
      event.repeat ||
      (document.fullscreenElement
        ? document.fullscreenElement !== event.currentTarget
        : document.fullscreenEnabled === false ||
          !event.currentTarget.requestFullscreen)
    )
      return
    event.preventDefault()
    void state.toggleFullscreen()
    return
  }
  const letter = key.toLowerCase()
  if (panel) {
    if (panel.selectTool && (letter === 'v' || letter === 'l')) {
      panel.selectTool(letter === 'v' ? 'pointer' : 'laser')
      event.preventDefault()
    }
    return
  }
  if (letter === 'n' && toggleNavigation && !event.repeat) {
    toggleNavigation()
    event.preventDefault()
    return
  }
  const tabList =
    target instanceof Element && target.closest('[role="tablist"]')
  const presentationTabArrow =
    tabList &&
    tabList.hasAttribute('data-ramis-tabs-list') &&
    (key === 'ArrowLeft' || key === 'ArrowRight')
  if (
    !state.isReady ||
    (tabList && !presentationTabArrow) ||
    (target instanceof Element &&
      target.closest(
        '[role="menu"],[role="slider"],[role="spinbutton"],[role="combobox"],[role="listbox"],[role="grid"],[role="tree"]',
      ))
  )
    return
  switch (key) {
    case 'ArrowLeft':
    case 'PageUp':
      if (!state.canPrevious) return
      state.previous()
      break
    case 'ArrowRight':
    case 'PageDown':
      if (!state.canNext) return
      state.next()
      break
    case 'Home':
      if (state.currentIndex === 0) return
      state.goTo(0)
      break
    case 'End':
      if (state.currentIndex >= state.totalSlides - 1) return
      state.goTo(state.totalSlides - 1)
      break
    default:
      return
  }
  event.preventDefault()
}
