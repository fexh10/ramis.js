import { Presentation, Slide, Fragment, presentationThemes } from 'ramisjs';

export default function Example() {
  return (
    <div style={{ aspectRatio: '16 / 9' }}>
      <Presentation presentationTheme={presentationThemes.midnight}>
        <Slide>
          <div style={{ padding: 100, fontSize: 76 }}>
            <h2>Reveal ideas</h2>
            <Fragment effect="fade-up"><p>First idea</p></Fragment>
            <Fragment effect="fade-up"><p>Second idea</p></Fragment>
            <Fragment effect="fade-up"><p>Third idea</p></Fragment>
          </div>
        </Slide>
      </Presentation>
    </div>
  );
}
