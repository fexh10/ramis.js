import type { KeyboardEvent } from 'react'
import type { PresentationState } from './context'

export function handleKey(
  event: KeyboardEvent<HTMLElement>,
  state: PresentationState,
  overlayOpen = false,
) {
  const { target, key, ctrlKey, metaKey, altKey, defaultPrevented } = event
  if (
    defaultPrevented ||
    ctrlKey ||
    metaKey ||
    altKey ||
    event.nativeEvent.isComposing
  )
    return
  if (
    target instanceof Element &&
    target.closest(
      'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]',
    )
  )
    return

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
  if (overlayOpen || !state.isReady) return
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
      if (!state.canPrevious) return
      state.goTo(0)
      break
    case 'End':
      if (!state.canNext) return
      state.goTo(state.totalSlides - 1)
      break
    default:
      return
  }
  event.preventDefault()
}
