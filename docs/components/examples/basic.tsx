import { Presentation, Slide, presentationThemes } from 'ramisjs';

export default function Example() {
  return (
    <div style={{ aspectRatio: '16 / 9' }}>
      <Presentation presentationTheme={presentationThemes.midnight} slideNumber="c/t" progress>
        <Slide title="Welcome">
          <h1 style={{ fontSize: 110 }}>Hello, Ramis.js!</h1>
        </Slide>
        <Slide title="Next">
          <h2 style={{ fontSize: 90 }}>Your second slide.</h2>
        </Slide>
      </Presentation>
    </div>
  );
}
