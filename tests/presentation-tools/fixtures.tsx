import { DetailPanel, InfoTrigger, Presentation, Slide } from '../../src'
import type { PresentationProps, PresentationToolsOptions } from '../../src'

export function Deck({
  tools,
  onAction,
  keyboardShortcuts,
}: {
  tools?: PresentationToolsOptions
  onAction?: () => void
  keyboardShortcuts?: PresentationProps['keyboardShortcuts']
}) {
  return (
    <Presentation tools={tools} keyboardShortcuts={keyboardShortcuts}>
      <Slide id="one" title="First">
        <p>Slide copy</p>
        <button onClick={onAction}>Interactive content</button>
        <input aria-label="Slide notes" />
        <textarea aria-label="Slide textarea" tabIndex={-1} />
        <div
          aria-label="Slide editor"
          contentEditable="plaintext-only"
          tabIndex={-1}
        />
        <InfoTrigger target="detail" />
        <DetailPanel id="detail" title="Details">
          <label>
            Panel notes
            <input />
          </label>
          <button onClick={onAction}>Panel action</button>
          <textarea aria-label="Panel textarea" tabIndex={-1} />
          <div
            aria-label="Panel editor"
            contentEditable
            suppressContentEditableWarning
            tabIndex={-1}
          >
            <span>Editable text</span>
          </div>
        </DetailPanel>
      </Slide>
      <Slide id="two" title="Second" />
    </Presentation>
  )
}
