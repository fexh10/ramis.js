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
        <InfoTrigger target="detail" />
        <DetailPanel id="detail" title="Details">
          <input aria-label="Panel notes" />
          <button onClick={onAction}>Panel action</button>
        </DetailPanel>
      </Slide>
      <Slide id="two" title="Second" />
    </Presentation>
  )
}
