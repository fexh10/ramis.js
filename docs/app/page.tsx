'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRef } from 'react';
import { Brand } from '@/lib/brand';
import 'ramisjs/styles.css';

const repository = 'https://github.com/fexh10/ramis.js';

function GitHubIcon() {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 .75a11.25 11.25 0 0 0-3.56 21.92c.57.1.77-.24.77-.54v-2.1c-3.13.68-3.79-1.33-3.79-1.33-.51-1.3-1.25-1.64-1.25-1.64-1.02-.7.08-.69.08-.69 1.13.08 1.72 1.16 1.72 1.16 1 1.72 2.64 1.23 3.28.94.1-.73.39-1.23.71-1.51-2.5-.29-5.13-1.25-5.13-5.56 0-1.23.44-2.23 1.16-3.02-.12-.29-.5-1.43.11-2.98 0 0 .95-.3 3.09 1.15a10.75 10.75 0 0 1 5.63 0c2.15-1.45 3.09-1.15 3.09-1.15.62 1.55.23 2.69.12 2.98.72.79 1.15 1.79 1.15 3.02 0 4.32-2.63 5.27-5.14 5.55.4.35.76 1.03.76 2.08v3.08c0 .3.21.65.78.54A11.25 11.25 0 0 0 12 .75Z" />
    </svg>
  );
}

function DocsIcon() {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 7c-3-3-7-3-10-2v14c3-1 7-1 10 2 3-3 7-3 10-2V5c-3-1-7-1-10 2Zm0 0v14" />
    </svg>
  );
}

const shortcuts = [
  { key: '← / →', label: 'Navigate' },
  { key: 'F', label: 'Fullscreen' },
  { key: 'N', label: 'Navigation bar' },
  { key: 'T', label: 'Tools' },
  { key: 'Esc', label: 'Exit fullscreen' },
];

const demoTools = [
  { tool: 'pointer', label: 'Pointer', key: 'V' },
  { tool: 'laser', label: 'Laser', key: 'L' },
  { tool: 'pen', label: 'Pen', key: 'P' },
] as const;

const LiveDemo = dynamic(
  async () => {
    const { Presentation, Slide, Fragment } = await import('ramisjs');

    return function Demo() {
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
    };
  },
  {
    ssr: false,
    loading: () => (
      <div className="grid aspect-video place-items-center text-sm text-zinc-400">
        Loading presentation…
      </div>
    ),
  },
);

const features = [
  { title: 'React-native composition', description: 'Build slides with JSX and reuse your own React components.' },
  { title: 'Interactive content', description: 'Keep tabs, carousels and contextual detail panels inside your presentation.' },
  { title: 'Presenter tools', description: 'Navigate fragments, annotate slides and switch to fullscreen.' },
];

function PrivacyDialog() {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="cursor-pointer transition hover:text-white focus-visible:outline-2 focus-visible:outline-green-400"
      >
        Privacy policy
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="privacy-title"
        className="fixed inset-0 m-auto max-h-[85dvh] w-[90vw] max-w-lg overflow-auto rounded-xl border border-zinc-700 bg-zinc-950 p-6 text-zinc-100 shadow-xl backdrop:bg-black/70"
      >
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 id="privacy-title" className="text-xl font-semibold">Privacy policy</h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close privacy policy" className="grid size-8 cursor-pointer place-items-center rounded-md text-xl text-zinc-400 hover:bg-zinc-800 hover:text-white focus-visible:outline-2 focus-visible:outline-green-400">×</button>
        </div>
        <div className="space-y-4 text-sm leading-relaxed text-zinc-300">
          <p>This website does not use advertising or analytics trackers, and does not set tracking cookies. No user account is required to read the documentation or try the interactive demo.</p>
          <p>The demo may save your interface theme preference in your browser's local storage. This preference is not used to track you. Documentation search processes your query to return relevant results.</p>
          <p>Our hosting provider may process technical request data to deliver and secure the website. Links to GitHub lead to an external service subject to its own privacy policy.</p>
        </div>
        <button type="button" onClick={() => dialog.current?.close()} className="mt-6 cursor-pointer rounded-lg border border-zinc-700 px-4 py-2 text-sm font-medium hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-green-400">Close</button>
      </dialog>
    </>
  );
}

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6">
      <header className="flex items-center justify-between gap-4 border-b border-zinc-800 py-4">
        <Link href="/" className="shrink-0 rounded-sm focus-visible:outline-2 focus-visible:outline-green-400">
          <Brand />
        </Link>
        <nav className="flex items-center gap-4 text-sm text-zinc-400 sm:gap-6" aria-label="Main navigation">
          <Link className="flex items-center gap-2 transition hover:text-white" href="/docs"><DocsIcon /> Docs</Link>
          <a className="flex items-center gap-2 transition hover:text-white" href={repository}><GitHubIcon /> GitHub</a>
        </nav>
      </header>
      <section className="grid items-center gap-12 py-20 lg:grid-cols-2 lg:py-28">
        <div className="flex flex-col items-start gap-6">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-green-400">React presentation library</p>
          <h1 className="text-5xl font-semibold leading-tight tracking-tight text-zinc-50 sm:text-6xl">Build interactive presentations with React.</h1>
          <p className="text-lg leading-relaxed text-zinc-400">Compose slides in JSX, enrich them with interactive components, and present with built-in tools. Designed for developers, powered by Reveal.js.</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/docs" className="rounded-lg bg-green-500 px-5 py-3 text-sm font-semibold text-green-950 transition hover:bg-green-400">Get started</Link>
            <a href={repository} className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-5 py-3 text-sm font-semibold text-zinc-200 transition hover:border-zinc-500"><GitHubIcon /> View on GitHub</a>
          </div>
        </div>
        <div className="min-w-0 rounded-xl border border-zinc-800 bg-zinc-900/40 p-3">
          <div className="flex items-center justify-between px-2 pb-3 text-xs text-zinc-400">
            <span>Interactive preview</span>
            <span className="text-green-400">Live demo</span>
          </div>
          <LiveDemo />
          <div className="space-y-2 px-2 pt-3 text-xs text-zinc-400">
            <p>Click the presentation to focus it. In fullscreen, use N and T to show or hide the bars.</p>
            <div className="flex flex-wrap gap-x-3 gap-y-2">
              {shortcuts.map(({ key, label }) => (
                <span key={key} className="inline-flex items-center gap-1.5">
                  <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] text-zinc-200">{key}</kbd>
                  {label}
                </span>
              ))}
            </div>
          </div>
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
      <footer className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t border-zinc-800 py-6 text-sm text-zinc-400">
        <a href={repository} className="flex items-center gap-2 transition hover:text-white"><GitHubIcon /> GitHub repository</a>
        <PrivacyDialog />
      </footer>
    </main>
  );
}
