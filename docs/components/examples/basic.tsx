import { Presentation, Slide, presentationThemes } from 'ramisjs';

export default function Example() {
  return (
    <div style={{ containerType: 'inline-size' }}>
    <div style={{ height: 'calc(100cqw * 9 / 16 + 88px)', minHeight: 280 }}>
      <Presentation presentationTheme={presentationThemes.midnight} slideNumber="c/t" progress>
        <Slide title="Welcome">
          <div style={{ height: '100%', display: 'grid', placeItems: 'center', padding: 100 }}><h1 style={{ fontSize: 110, lineHeight: 1.15, textAlign: 'center' }}>Hello, Ramis.js!</h1></div>
        </Slide>
        <Slide title="Next">
          <div style={{ height: '100%', display: 'grid', placeItems: 'center', padding: 100 }}><h2 style={{ fontSize: 90, lineHeight: 1.2, textAlign: 'center' }}>Your second slide.</h2></div>
        </Slide>
      </Presentation>
    </div>
    </div>
  );
}
