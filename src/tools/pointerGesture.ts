interface GestureHandlers {
  start(event: PointerEvent): boolean
  move(events: readonly PointerEvent[]): void
  finish(event?: PointerEvent): void
  cancel(): void
  hover?(event: PointerEvent): void
  leave?(): void
}

export function bindPointerGesture(
  surface: HTMLElement,
  handlers: GestureHandlers,
  captureTarget = surface,
) {
  let pointer: number | undefined
  let observedPrimaryButton = false

  function release() {
    const id = pointer
    if (id === undefined) return false
    pointer = undefined
    window.removeEventListener('pointerup', pointerUp, true)
    window.removeEventListener('pointercancel', pointerCancel, true)
    window.removeEventListener('blur', cancel)
    if (captureTarget.hasPointerCapture?.(id))
      captureTarget.releasePointerCapture(id)
    return true
  }

  function cancel() {
    if (release()) handlers.cancel()
  }

  function pointerUp(event: PointerEvent) {
    if (pointer === undefined || event.pointerId !== pointer) return
    release()
    handlers.finish(event)
  }

  function pointerCancel(event: PointerEvent) {
    if (pointer !== undefined && event.pointerId === pointer) cancel()
  }

  function pointerDown(event: PointerEvent) {
    if (pointer !== undefined || event.button !== 0 || !handlers.start(event))
      return
    pointer = event.pointerId
    observedPrimaryButton = !!(event.buttons & 1)
    event.preventDefault()
    window.addEventListener('pointerup', pointerUp, true)
    window.addEventListener('pointercancel', pointerCancel, true)
    window.addEventListener('blur', cancel)
    try {
      captureTarget.setPointerCapture?.(pointer)
    } catch (error) {
      // The pointer can become inactive as the browser changes surfaces.
      if (!(error instanceof DOMException) || error.name !== 'NotFoundError')
        throw error
      cancel()
    }
  }

  function pointerMove(event: PointerEvent) {
    if (pointer === undefined) {
      if (event.pointerType !== 'touch') handlers.hover?.(event)
      return
    }
    if (event.pointerId !== pointer) return
    if (
      event.pointerType === 'mouse' &&
      !(event.buttons & 1) &&
      (observedPrimaryButton || event.buttons !== 0)
    ) {
      // A mouse can release its primary button while a secondary button is held.
      release()
      handlers.finish()
      return
    }
    if (event.buttons & 1) observedPrimaryButton = true
    const coalesced = event.getCoalescedEvents?.()
    handlers.move(coalesced?.length ? coalesced : [event])
  }

  surface.addEventListener('pointerdown', pointerDown, true)
  surface.addEventListener('pointermove', pointerMove)
  surface.addEventListener('pointerleave', pointerLeave)
  surface.addEventListener('lostpointercapture', pointerCancel)

  function pointerLeave() {
    handlers.leave?.()
  }

  return {
    cancel,
    destroy() {
      cancel()
      surface.removeEventListener('pointerdown', pointerDown, true)
      surface.removeEventListener('pointermove', pointerMove)
      surface.removeEventListener('pointerleave', pointerLeave)
      surface.removeEventListener('lostpointercapture', pointerCancel)
    },
  }
}
