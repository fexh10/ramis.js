import type { RevealApi } from 'reveal.js'

function replaceMethod<T extends object, K extends keyof T>(
  target: T,
  key: K,
  method: T[K],
) {
  const descriptor = Object.getOwnPropertyDescriptor(target, key)
  target[key] = method
  return () => {
    if (descriptor) Object.defineProperty(target, key, descriptor)
    else delete target[key]
  }
}

function suppressPendingReady(viewport: HTMLElement, canvas: HTMLElement) {
  // Reveal 6.0.2 queues the ready event and these class changes in a timer
  // with no cancellation handle. Consume that task on this deck's elements.
  const add = viewport.classList.add
  const remove = canvas.classList.remove
  const dispatch = viewport.dispatchEvent
  let announcingReady = false
  const restoreAdd = replaceMethod(viewport.classList, 'add', (...tokens) => {
    if (tokens.length === 1 && tokens[0] === 'ready') {
      announcingReady = true
      return
    }
    if (tokens.length === 1 && tokens[0] === 'has-parallax-background') return
    add.apply(viewport.classList, tokens)
  })
  const restoreRemove = replaceMethod(
    canvas.classList,
    'remove',
    (...tokens) => {
      if (tokens.length === 1 && tokens[0] === 'no-transition') return
      remove.apply(canvas.classList, tokens)
    },
  )
  const restoreDispatch = replaceMethod(viewport, 'dispatchEvent', (event) => {
    if (event.type !== 'ready' || !announcingReady)
      return dispatch.call(viewport, event)
    restoreAdd()
    restoreRemove()
    restoreDispatch()
    return true
  })
}

export class RevealStartup {
  private cancelled = false
  private nativeReady = false
  private readyListener?: EventListener
  private finish?: () => void

  initialize(deck: RevealApi, viewport: HTMLElement) {
    const cancelled = new Promise<void>((resolve) => {
      this.finish = resolve
    })
    const add = viewport.addEventListener
    // Reveal installs its promise resolver synchronously on this viewport.
    // Retain a removable listener and ignore ready events from nested decks.
    const restore = replaceMethod(
      viewport,
      'addEventListener',
      (
        type: string,
        listener: EventListenerOrEventListenerObject | null,
        options?: boolean | AddEventListenerOptions,
      ) => {
        if (!listener) return
        if (type !== 'ready' || typeof listener !== 'function')
          return add.call(viewport, type, listener, options)
        if (this.cancelled) return
        this.readyListener = (event) => {
          if (event.target !== viewport || !deck.isReady()) return
          this.nativeReady = true
          this.removeReadyListener(viewport)
          listener.call(viewport, event)
        }
        add.call(viewport, type, this.readyListener, true)
      },
    )
    try {
      return Promise.race([deck.initialize(), cancelled])
    } finally {
      restore()
    }
  }

  private removeReadyListener(viewport: HTMLElement) {
    if (!this.readyListener) return
    viewport.removeEventListener('ready', this.readyListener, true)
    this.readyListener = undefined
  }

  cancel(deck: RevealApi, viewport: HTMLElement, canvas: HTMLElement) {
    this.cancelled = true
    this.removeReadyListener(viewport)
    this.finish?.()
    this.finish = undefined
    // Native destroy skips this removal when startup has yet to run.
    window.removeEventListener('load', deck.layout, false)
    if (
      deck.isReady() &&
      !this.nativeReady &&
      !viewport.classList.contains('ready')
    )
      suppressPendingReady(viewport, canvas)
  }
}
