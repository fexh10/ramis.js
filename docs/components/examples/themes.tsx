import { useState } from 'react';
import { Presentation, Slide, Highlight, presentationThemes } from 'ramisjs';

type ThemeName = keyof typeof presentationThemes;
const names = Object.keys(presentationThemes) as ThemeName[];

export default function Example() {
  const [name, setName] = useState<ThemeName>('editorial');
  const theme = presentationThemes[name];

  return (
    <div style={{ containerType: 'inline-size' }}>
      <div role="group" aria-label="Presentation theme" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        {names.map((preset) => (
          <button
            key={preset}
            type="button"
            aria-pressed={name === preset}
            onClick={() => setName(preset)}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '8px 12px', borderRadius: 8, cursor: 'pointer',
              border: '1px solid ' + (name === preset ? 'var(--color-fd-primary)' : 'var(--color-fd-border)'),
              background: name === preset ? 'var(--color-fd-muted)' : 'transparent',
              color: 'var(--color-fd-foreground)', fontSize: 13,
              fontWeight: name === preset ? 600 : 400,
              textTransform: 'capitalize',
            }}
          >
            <span aria-hidden="true" style={{ width: 18, height: 18, borderRadius: 4, background: presentationThemes[preset].background.color, border: '1px solid #888', display: 'grid', placeItems: 'center' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: presentationThemes[preset].accentColor }} />
            </span>
            {preset}
          </button>
        ))}
      </div>
      <div style={{ height: 'calc(100cqw * 9 / 16 + 88px)', minHeight: 280 }}>
        <Presentation presentationTheme={theme} slideNumber="c/t" progress>
          <Slide title="Theme preview">
            <div style={{ height: '100%', padding: 100, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 40, lineHeight: 1.3 }}>
              <p style={{ fontSize: 44, color: theme.accentColor, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 4 }}>Theme preview</p>
              <h2 style={{ fontSize: 116, fontWeight: 700, textTransform: 'capitalize' }}>{name} theme</h2>
              <p style={{ fontSize: 72 }}>Emphasize a <Highlight>key idea</Highlight>.</p>
              <div style={{ display: 'flex', gap: 24 }}>
                {[theme.background.color, theme.color, theme.accentColor, theme.highlightColor].map((color, index) => (
                  <span key={index} style={{ width: 88, height: 88, background: color, border: '2px solid ' + theme.color, borderRadius: 16 }} />
                ))}
              </div>
            </div>
          </Slide>
        </Presentation>
      </div>
    </div>
  );
}
