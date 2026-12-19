import { Presentation, Slide, presentationThemes } from 'ramisjs';

export default function Example() {
  return (
    <div style={{ containerType: 'inline-size' }}>
    <div style={{ height: 'calc(100cqw * 9 / 16 + 88px)', minHeight: 280 }}>
      <Presentation presentationTheme={presentationThemes.midnight} tools={{ pen: { color: '#4ade80', thickness: 8 } }}>
        <Slide>
          <div style={{ padding: 100, fontSize: 72, lineHeight: 1.3, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 32 }}>
            <h2>Make your point.</h2>
            <p>Open the tools bar with T.</p>
            <p>Choose Pen or Laser, then draw.</p>
          </div>
        </Slide>
      </Presentation>
    </div>
    </div>
  );
}
