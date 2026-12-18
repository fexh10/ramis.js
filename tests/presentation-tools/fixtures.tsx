import { DetailPanel, InfoTrigger, Presentation, Slide } from '../../src'
import type { PresentationToolsOptions } from '../../src'

export function Deck({
  tools,
  onAction,
}: {
  tools?: PresentationToolsOptions
  onAction?: () => void
}) {
  return (
    <Presentation tools={tools}>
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
