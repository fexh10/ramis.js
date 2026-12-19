import { isAvailable } from './visibility'

// Focus is shared by all presentations in a document.
const modalStacks = new WeakMap<Document, HTMLElement[]>()
const pendingRecovery = new WeakMap<Document, ReturnType<typeof setTimeout>>()

function topModal(document: Document) {
  return modalStacks
    .get(document)
    ?.findLast(
      (dialog) =>
        dialog.isConnected &&
        !dialog.parentElement?.hidden &&
        (!document.fullscreenElement ||
          document.fullscreenElement.contains(dialog)),
    )
}

export function isTopModal(dialog: HTMLElement) {
  return topModal(dialog.ownerDocument) === dialog
}

function tabStops(dialog: HTMLElement) {
  const items = Array.from(
    dialog.querySelectorAll<HTMLElement>(
      'button,input,textarea,select,a[href],area[href],[tabindex],[contenteditable]:not([contenteditable="false"]),summary,iframe,audio[controls],video[controls]',
    ),
  ).filter(
    (item) =>
      (item.tabIndex >= 0 ||
        (item.isContentEditable && !item.hasAttribute('tabindex'))) &&
      item.checkVisibility?.() !== false &&
      isAvailable(item),
  )
  const order = (item: HTMLElement) =>
    item.tabIndex > 0 ? item.tabIndex : Infinity
  return items
    .sort((a, b) => order(a) - order(b))
    .filter((item) => {
      if (
        !(item instanceof HTMLInputElement) ||
        item.type !== 'radio' ||
        !item.name
      )
        return true
      const group = items.filter(
        (other): other is HTMLInputElement =>
          other instanceof HTMLInputElement &&
          other.type === 'radio' &&
          other.name === item.name &&
          other.form === item.form,
      )
      return item === (group.find((radio) => radio.checked) ?? group[0])
    })
}

export function keepModalFocus(document: Document) {
  const dialog = topModal(document)
  if (!dialog) return
  const focused = document.activeElement
  if (focused && dialog.contains(focused) && isAvailable(focused)) return
  moveModalFocus(dialog, false, true)
}

export function scheduleModalFocus(document: Document) {
  if (pendingRecovery.has(document)) return
  // Safari can run microtasks between blur and the next control receiving
  // focus. Let pointer and label activation finish before recovering focus.
  pendingRecovery.set(
    document,
    setTimeout(() => {
      pendingRecovery.delete(document)
      keepModalFocus(document)
    }, 0),
  )
}

export function moveModalFocus(
  dialog: HTMLElement,
  backwards: boolean,
  preventScroll = false,
) {
  const items = tabStops(dialog)
  if (backwards) items.reverse()
  const document = dialog.ownerDocument
  const index = items.findIndex((item) => item === document.activeElement)
  for (let step = 1; step <= items.length; step++) {
    const candidate = items[(index + step) % items.length]
    candidate.focus({ preventScroll })
    if (document.activeElement === candidate) return
  }
  dialog.focus({ preventScroll })
}

export function registerModal(dialog: HTMLElement) {
  const document = dialog.ownerDocument
  const stack = modalStacks.get(document) ?? []
  modalStacks.set(document, stack)
  stack.push(dialog)
  const restore = () => keepModalFocus(document)
  const afterBlur = () => scheduleModalFocus(document)
  function afterClick() {
    if (document.activeElement === document.body) afterBlur()
  }
  document.addEventListener('focusin', restore, true)
  document.addEventListener('focusout', afterBlur, true)
  dialog.addEventListener('click', afterClick, true)
  restore()
  return () => {
    document.removeEventListener('focusin', restore, true)
    document.removeEventListener('focusout', afterBlur, true)
    dialog.removeEventListener('click', afterClick, true)
    stack.splice(stack.indexOf(dialog), 1)
    if (!stack.length) {
      modalStacks.delete(document)
      clearTimeout(pendingRecovery.get(document))
      pendingRecovery.delete(document)
    } else queueMicrotask(restore)
  }
}
