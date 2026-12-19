'use client';

import dynamic from 'next/dynamic';
import { useId, useRef, useState } from 'react';
import type { ReactNode, KeyboardEvent } from 'react';
import 'ramisjs/styles.css';

const loading = () => <div className="grid min-h-40 place-items-center text-sm text-fd-muted-foreground">Loading preview…</div>;

const demos = {
  basic: dynamic(() => import('./examples/basic'), { ssr: false, loading }),
  fragments: dynamic(() => import('./examples/fragments'), { ssr: false, loading }),
  carousel: dynamic(() => import('./examples/carousel'), { ssr: false, loading }),
  tabs: dynamic(() => import('./examples/tabs'), { ssr: false, loading }),
  details: dynamic(() => import('./examples/details'), { ssr: false, loading }),
  tools: dynamic(() => import('./examples/tools'), { ssr: false, loading }),
  themes: dynamic(() => import('./examples/themes'), { ssr: false, loading }),
};

export function ComponentPreview({ name, children }: { name: keyof typeof demos; children: ReactNode }) {
  const [tab, setTab] = useState<'preview' | 'code'>('preview');
  const [revision, setRevision] = useState(0);
  const id = useId();
  const tabs = useRef<HTMLDivElement>(null);
  const Demo = demos[name];

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 'preview' : event.key === 'End' ? 'code' : tab === 'preview' ? 'code' : 'preview';
    setTab(next);
    tabs.current?.querySelector<HTMLButtonElement>('[data-tab="' + next + '"]')?.focus();
  }

  return (
    <div className="not-prose my-6 min-w-0 overflow-hidden rounded-xl border border-fd-border">
      <div className="flex items-center justify-between border-b border-fd-border bg-fd-muted/40 px-3">
        <div ref={tabs} role="tablist" aria-label="Example view" onKeyDown={handleKey} className="flex gap-4">
          {(['preview', 'code'] as const).map((value) => (
            <button key={value} type="button" role="tab" data-tab={value} id={id + '-' + value} aria-controls={id + '-' + value + '-panel'} aria-selected={tab === value} tabIndex={tab === value ? 0 : -1} onClick={() => setTab(value)} className={'cursor-pointer border-b-2 px-1 py-3 text-sm font-medium ' + (tab === value ? 'border-fd-primary text-fd-foreground' : 'border-transparent text-fd-muted-foreground')}>
              {value === 'preview' ? 'Preview' : 'Code'}
            </button>
          ))}
        </div>
        {tab === 'preview' && <button type="button" onClick={() => setRevision((value) => value + 1)} className="cursor-pointer rounded px-2 py-1 text-xs text-fd-muted-foreground hover:bg-fd-muted">Reset</button>}
      </div>
      <div role="tabpanel" id={id + '-preview-panel'} aria-labelledby={id + '-preview'} hidden={tab !== 'preview'} className="min-w-0 p-4 sm:p-6" style={{ lineHeight: 1.5 }}>
        {tab === 'preview' && <div className="ramis-docs-preview"><Demo key={revision} /></div>}
      </div>
      <div role="tabpanel" id={id + '-code-panel'} aria-labelledby={id + '-code'} hidden={tab !== 'code'} className="min-w-0 overflow-auto px-3">
        {children}
      </div>
    </div>
  );
}
