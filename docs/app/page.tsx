'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import 'ramisjs/styles.css';

const LiveDemo = dynamic(
  async () => {
    const { Presentation, Slide, Fragment } = await import('ramisjs');

    return function Demo() {
      return (
        <Presentation slideNumber="c/t" progress>
          <Slide title="Welcome" background={{ color: '#101827' }}>
            <div style={{ padding: 48, color: '#f4f4f5' }}>
              <p style={{ color: '#4ade80', fontSize: 24 }}>RAMIS.JS / LIVE DEMO</p>
              <h2 style={{ fontSize: 64, lineHeight: 1.1 }}>Slides are React components.</h2>
              <p style={{ fontSize: 28, color: '#a1a1aa' }}>Use the navigation controls to explore.</p>
            </div>
          </Slide>
          <Slide title="Fragments" background={{ color: '#101827' }}>
            <div style={{ padding: 48, color: '#f4f4f5', fontSize: 32 }}>
              <h2 style={{ fontSize: 52 }}>Reveal ideas step by step.</h2>
              <Fragment><p>01 — Compose with JSX.</p></Fragment>
              <Fragment><p>02 — Add interactive content.</p></Fragment>
              <Fragment><p>03 — Present your way.</p></Fragment>
            </div>
          </Slide>
          <Slide title="Presenter tools" background={{ color: '#101827' }}>
            <div style={{ padding: 48, color: '#f4f4f5' }}>
              <h2 style={{ fontSize: 52 }}>Make your point.</h2>
              <p style={{ fontSize: 28 }}>Explore the presentation toolbar, or enter fullscreen.</p>
              <div style={{ display: 'flex', gap: 16, marginTop: 32 }}>
                {['Pointer', 'Laser', 'Pen'].map((tool) => (
                  <span key={tool} style={{ border: '1px solid #475569', borderRadius: 12, padding: 20, fontSize: 26 }}>{tool}</span>
                ))}
              </div>
            </div>
          </Slide>
        </Presentation>
      );
    };
  },
  {
    ssr: false,
    loading: () => <div className="grid aspect-video place-items-center text-sm text-zinc-400">Loading presentation…</div>,
  },
);

const features = [
  { title: 'React-native composition', description: 'Build slides with JSX and reuse your own React components.' },
  { title: 'Interactive content', description: 'Keep tabs, carousels and contextual detail panels inside your presentation.' },
  { title: 'Presenter tools', description: 'Navigate fragments, annotate slides and switch to fullscreen.' },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6">
      <header className="flex items-center justify-between border-b border-zinc-800 py-6">
        <Link href="/" className="flex items-center gap-3 text-xl font-semibold tracking-tight text-zinc-50">
          <svg aria-hidden="true" width="30" height="30" viewBox="0 0 32 32" fill="none">
            <rect x="3" y="5" width="22" height="16" rx="3" stroke="#4ade80" strokeWidth="2" />
            <path d="M9 25h17a3 3 0 0 0 3-3V12M10 16l4-5 5 5" stroke="#4ade80" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Ramis.js
        </Link>
        <nav className="flex items-center gap-6 text-sm text-zinc-400" aria-label="Main navigation">
          <Link className="hover:text-white" href="/docs">Docs</Link>
          <a className="hover:text-white" href="https://github.com/fexh10/ramis.js">GitHub</a>
        </nav>
      </header>
      <section className="grid items-center gap-12 py-20 lg:grid-cols-2 lg:py-28">
        <div className="flex flex-col items-start gap-6">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-green-400">React presentation library</p>
          <h1 className="text-5xl font-semibold leading-tight tracking-tight text-zinc-50 sm:text-6xl">Build interactive presentations with React.</h1>
          <p className="text-lg leading-relaxed text-zinc-400">Compose slides in JSX, enrich them with interactive components, and present with built-in tools. Designed for developers, powered by Reveal.js.</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/docs" className="rounded-lg bg-green-500 px-5 py-3 text-sm font-semibold text-green-950 transition hover:bg-green-400">Get started</Link>
            <a href="https://github.com/fexh10/ramis.js" className="rounded-lg border border-zinc-700 px-5 py-3 text-sm font-semibold text-zinc-200 transition hover:border-zinc-500">View on GitHub</a>
          </div>
        </div>
        <div className="min-w-0 rounded-xl border border-zinc-800 bg-zinc-900/40 p-3">
          <div className="flex items-center justify-between px-2 pb-3 text-xs text-zinc-400">
            <span>Interactive preview</span>
            <span className="text-green-400">Live demo</span>
          </div>
          <LiveDemo />
        </div>
      </section>
      <section aria-label="Features" className="grid gap-8 border-t border-zinc-800 py-12 md:grid-cols-3">
        {features.map((feature) => (
          <div key={feature.title}>
            <h2 className="mb-2 font-semibold text-zinc-100">{feature.title}</h2>
            <p className="text-sm leading-relaxed text-zinc-400">{feature.description}</p>
          </div>
        ))}
      </section>
      <footer className="mt-auto border-t border-zinc-800 py-6 text-sm text-zinc-500">Open source · React · TypeScript · MIT</footer>
    </main>
  );
}
