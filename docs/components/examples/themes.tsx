import { Presentation, Slide, Highlight, presentationThemes } from 'ramisjs';

export default function Example() {
  return (
    <div style={{ containerType: 'inline-size' }}>
    <div style={{ height: 'calc(100cqw * 9 / 16 + 88px)', minHeight: 280 }}>
      <Presentation presentationTheme={presentationThemes.editorial}>
        <Slide>
          <div style={{ padding: 100, fontSize: 90, lineHeight: 1.3, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 32 }}>
            <h2>Editorial theme</h2>
            <p>Emphasize a <Highlight>key idea</Highlight>.</p>
          </div>
        </Slide>
      </Presentation>
    </div>
    </div>
  );
}
