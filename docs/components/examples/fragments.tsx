import { Presentation, Slide, Fragment, presentationThemes } from 'ramisjs';

export default function Example() {
  return (
    <div style={{ aspectRatio: '16 / 9', minHeight: 280 }}>
      <Presentation presentationTheme={presentationThemes.midnight}>
        <Slide>
          <div style={{ padding: 100, fontSize: 76, lineHeight: 1.3, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 32 }}>
            <h2 style={{ fontSize: 110, fontWeight: 700 }}>Reveal ideas</h2>
            <Fragment as="p" effect="fade-up">First idea</Fragment>
            <Fragment as="p" effect="fade-up">Second idea</Fragment>
            <Fragment as="p" effect="fade-up">Third idea</Fragment>
          </div>
        </Slide>
      </Presentation>
    </div>
  );
}
