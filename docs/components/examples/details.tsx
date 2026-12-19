import { Presentation, Slide, InfoTrigger, DetailPanel, presentationThemes } from 'ramisjs';

export default function Example() {
  return (
    <div style={{ aspectRatio: '16 / 9' }}>
      <Presentation presentationTheme={presentationThemes.midnight}>
        <Slide>
          <div style={{ padding: 100, fontSize: 80 }}>
            <p>Additional context <InfoTrigger target="details" /></p>
            <DetailPanel id="details" title="Additional context">
              <p>This panel is not a separate slide.</p>
              <label>Notes <input type="text" /></label>
            </DetailPanel>
          </div>
        </Slide>
      </Presentation>
    </div>
  );
}
