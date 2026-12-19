const textControl = 'input,textarea,[role="textbox"]'
const contentEditable =
  '[contenteditable]:is([contenteditable=""],[contenteditable="true" i],[contenteditable="plaintext-only" i],[contenteditable="false" i])'

export function isTextEditor(target: EventTarget | null) {
  if (!(target instanceof Element)) return false
  const editable = target.closest(contentEditable)
  return (
    !!target.closest(textControl) ||
    (editable !== null &&
      editable.getAttribute('contenteditable')?.toLowerCase() !== 'false')
  )
}

export function isEditorPointer(event: Event) {
  return event
    .composedPath()
    .some(
      (target) =>
        isTextEditor(target) ||
        (target instanceof HTMLLabelElement && isTextEditor(target.control)),
    )
}

export function focusedElement(document: Document) {
  let element = document.activeElement
  while (element?.shadowRoot?.activeElement)
    element = element.shadowRoot.activeElement
  return element
}
