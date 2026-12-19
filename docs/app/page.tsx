import Link from 'next/link';

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-6">
      <header className="flex items-center justify-between border-b border-zinc-800 py-6">
        <Link href="/" className="text-xl font-semibold tracking-tight text-green-400">Ramis.js</Link>
        <nav className="flex items-center gap-6 text-sm text-zinc-400" aria-label="Main navigation">
          <Link className="hover:text-white" href="/docs">Docs</Link>
          <a className="hover:text-white" href="https://github.com/fexh10/ramis.js">GitHub</a>
        </nav>
      </header>
      <section className="flex flex-1 flex-col items-start justify-center gap-7 py-28">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-green-400">React presentation library</p>
        <h1 className="max-w-3xl text-5xl font-semibold leading-tight tracking-tight text-zinc-50 sm:text-7xl">Build interactive presentations with React.</h1>
        <p className="max-w-2xl text-lg leading-relaxed text-zinc-400">Compose slides in JSX, enrich them with interactive components, and present with built-in tools. Designed for developers, powered by Reveal.js.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/docs" className="rounded-lg bg-green-500 px-5 py-3 text-sm font-semibold text-green-950 transition hover:bg-green-400">Get started</Link>
          <a href="https://github.com/fexh10/ramis.js" className="rounded-lg border border-zinc-700 px-5 py-3 text-sm font-semibold text-zinc-200 transition hover:border-zinc-500">View on GitHub</a>
        </div>
      </section>
      <footer className="border-t border-zinc-800 py-6 text-sm text-zinc-500">Open source · React · TypeScript · MIT</footer>
    </main>
  );
}
