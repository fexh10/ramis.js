import { ImageResponse } from 'next/og';
import { logoData } from '@/lib/social-logo';

export const alt = 'Ramis.js — Build interactive presentations with React';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  return new ImageResponse(
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', width: '100%', height: '100%', background: '#09090b', color: '#fafafa', padding: 70 }}>
      <div style={{ display: 'flex', color: '#4ade80', fontSize: 28, fontWeight: 600 }}>REACT PRESENTATION LIBRARY</div>
      <img src={logoData} width={920} height={307} alt="" style={{ marginLeft: -85, filter: 'brightness(2.4)' }} />
      <div style={{ display: 'flex', fontSize: 42, fontWeight: 600 }}>Build interactive presentations with React.</div>
      <div style={{ display: 'flex', fontSize: 25, color: '#a1a1aa', marginTop: 24 }}>JSX slides · Interactive components · Presenter tools</div>
    </div>,
    size,
  );
}
