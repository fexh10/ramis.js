import { Presentation, Slide, InfoTrigger, DetailPanel, presentationThemes } from 'ramisjs';

export default function Example() {
  return (
    <div style={{ containerType: 'inline-size' }}>
      <div style={{ height: 'calc(100cqw * 9 / 16 + 88px)', minHeight: 280 }}>
        <Presentation presentationTheme={presentationThemes.midnight}>
          <Slide title="Detail panel">
            <div style={{ height: '100%', padding: 100, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 48, lineHeight: 1.3 }}>
              <h2 style={{ fontSize: 88, fontWeight: 700 }}>Go beyond the slide.</h2>
              <div style={{ background: '#1e293b', border: '2px solid #475569', borderRadius: 28, padding: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 40 }}>
                <div>
                  <h3 style={{ fontSize: 64, fontWeight: 600 }}>Additional context</h3>
                  <p style={{ fontSize: 44, color: '#cbd5e1', marginTop: 16 }}>Explore the details without leaving this slide.</p>
                </div>
                <InfoTrigger target="details">
                  <button type="button" style={{ background: '#334155', border: '2px solid #64748b', borderRadius: 18, padding: '22px 32px', color: '#f8fafc', fontSize: 44, cursor: 'pointer', whiteSpace: 'nowrap' }}>Reveal content ↗</button>
                </InfoTrigger>
              </div>
              <p style={{ fontSize: 40, color: '#94a3b8' }}>Click the button to reveal hidden content.</p>
              <DetailPanel id="details" title="Additional context">
                <div style={{ display: 'grid', gap: 16, lineHeight: 1.5 }}>
                  <p>Detail panels keep supporting information separate from your main presentation.</p>
                  <div style={{ border: '1px solid #64748b', borderRadius: 10, padding: 16 }}>
                    <strong>Try it yourself</strong>
                    <label style={{ display: 'grid', gap: 8, marginTop: 12 }}>
                      Your notes
                      <input type="text" placeholder="Write a note…" style={{ border: '1px solid #64748b', borderRadius: 6, padding: 8, width: '100%' }} />
                    </label>
                  </div>
                </div>
              </DetailPanel>
            </div>
          </Slide>
        </Presentation>
      </div>
    </div>
  );
}
