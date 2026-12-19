import { Presentation, Slide, Fragment } from 'ramisjs';

export default function HomeDemo() {
  return (
    <Presentation
      slideNumber="c/t"
      progress
      className="home-demo"
      tools={{ enabled: true, pen: { color: '#4ade80', thickness: 8 } }}
    >
      <Slide title="Welcome" background={{ color: '#101827' }}>
        <div style={{ display: 'flex', height: '100%', flexDirection: 'column', justifyContent: 'center', padding: '100px 120px', color: '#f4f4f5', gap: 42 }}>
          <p style={{ color: '#4ade80', fontSize: 52, fontWeight: 600, letterSpacing: 4 }}>
            RAMIS.JS / LIVE DEMO
          </p>
          <h2 style={{ fontSize: 132, lineHeight: 1.1, fontWeight: 700 }}>
            Slides are React components.
          </h2>
          <p style={{ fontSize: 64, lineHeight: 1.35, color: '#cbd5e1' }}>
            Use the arrow keys to explore.
          </p>
          <p style={{ color: '#94a3b8', fontSize: 48 }}>
            Fullscreen: N — navigation · T — tools
          </p>
        </div>
      </Slide>

      <Slide title="Fragments" background={{ color: '#101827' }}>
        <div style={{ padding: '108px 120px', color: '#f4f4f5' }}>
          <p style={{ color: '#4ade80', fontSize: 52, fontWeight: 600, marginBottom: 36 }}>
            FRAGMENTS
          </p>
          <h2 style={{ fontSize: 114, lineHeight: 1.15, fontWeight: 700, marginBottom: 56 }}>
            Reveal ideas step by step.
          </h2>
          <div style={{ display: 'grid', gap: 30, fontSize: 72, color: '#cbd5e1' }}>
            <Fragment><p>01 — Compose with JSX.</p></Fragment>
            <Fragment><p>02 — Add interactive content.</p></Fragment>
            <Fragment><p>03 — Present your way.</p></Fragment>
          </div>
        </div>
      </Slide>

      <Slide title="Presenter tools" background={{ color: '#101827' }}>
        <div style={{ padding: '100px 120px', color: '#f4f4f5' }}>
          <p style={{ color: '#4ade80', fontSize: 52, fontWeight: 600, marginBottom: 36 }}>
            PRESENTER TOOLS
          </p>
          <h2 style={{ fontSize: 126, lineHeight: 1.1, fontWeight: 700, marginBottom: 40 }}>
            Make your point.
          </h2>
          <p style={{ fontSize: 64, lineHeight: 1.35, color: '#cbd5e1' }}>
            Open the presenter tools, select Laser or Pen,
            then click and drag on the slide.
          </p>
          <p style={{ fontSize: 48, color: '#94a3b8', marginTop: 52 }}>
            Press T for all tools · N for navigation in fullscreen
          </p>
        </div>
      </Slide>
    </Presentation>
  );
}
