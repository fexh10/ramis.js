import { Presentation, Slide, Highlight, presentationThemes } from 'ramisjs';

export default function Example() {
  return (
    <div style={{ aspectRatio: '16 / 9' }}>
      <Presentation presentationTheme={presentationThemes.editorial}>
        <Slide>
          <div style={{ padding: 100, fontSize: 90 }}>
            <h2>Editorial theme</h2>
            <p>Emphasize a <Highlight>key idea</Highlight>.</p>
          </div>
        </Slide>
      </Presentation>
    </div>
  );
}
