import { ImageResponse } from 'next/og';

export const alt = 'Ramis.js — Build interactive presentations with React';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  return new ImageResponse(
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', width: '100%', height: '100%', background: '#09090b', color: '#fafafa', padding: 80 }}>
      <div style={{ display: 'flex', color: '#4ade80', fontSize: 32, marginBottom: 30 }}>REACT PRESENTATION LIBRARY</div>
      <div style={{ display: 'flex', fontSize: 110, fontWeight: 700 }}>Ramis.js</div>
      <div style={{ display: 'flex', fontSize: 44, color: '#d4d4d8', marginTop: 24 }}>Build interactive presentations with React.</div>
      <div style={{ display: 'flex', fontSize: 26, color: '#a1a1aa', marginTop: 40 }}>JSX slides · Interactive components · Presenter tools</div>
    </div>,
    size,
  );
}
