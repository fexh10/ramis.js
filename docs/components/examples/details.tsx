import { Presentation, Slide, InfoTrigger, DetailPanel, presentationThemes } from 'ramisjs';

export default function Example() {
  return (
    <div style={{ containerType: 'inline-size' }}>
    <div style={{ height: 'calc(100cqw * 9 / 16 + 88px)', minHeight: 280 }}>
      <Presentation presentationTheme={presentationThemes.midnight}>
        <Slide>
          <div style={{ padding: 100, fontSize: 80, lineHeight: 1.3, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 32 }}>
            <p>Additional context <InfoTrigger target="details" /></p>
            <DetailPanel id="details" title="Additional context">
              <p>This panel is not a separate slide.</p>
              <label>Notes <input type="text" /></label>
            </DetailPanel>
          </div>
        </Slide>
      </Presentation>
    </div>
    </div>
  );
}
