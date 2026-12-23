import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { log } from 'node:console'
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { argv, env, execPath } from 'node:process'
import { fileURLToPath, URL } from 'node:url'
import { build } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const npm = env.npm_execpath
if (!npm) throw new Error('Run this check with npm run test:package.')

const workspace = mkdtempSync(join(tmpdir(), 'ramisjs-consumers-'))
const installed = join(root, 'node_modules')
const tsc = join(installed, 'typescript', 'bin', 'tsc')
const checkMatrix = argv.includes('--matrix')
const resolutions = [
  ['Bundler', 'ESNext'],
  ['NodeNext', 'NodeNext'],
]

function exportTargets(entry) {
  if (typeof entry === 'string') return [entry]
  return entry ? Object.values(entry).flatMap(exportTargets) : []
}

function checkPackedTargets(files) {
  const { main, types, exports } = JSON.parse(
    readFileSync(join(root, 'package.json'), 'utf8'),
  )
  const packedFiles = new Map(files.map(({ path, size }) => [path, size]))
  const targets = new Set([main, types, ...exportTargets(exports)])
  for (const target of targets) {
    const size = packedFiles.get(target.replace(/^\.\//, ''))
    assert.ok(size > 0, `Missing or empty packed entry point: ${target}`)
  }
  log(`  All ${targets.size} package entry points are present in the archive`)
}

async function checkPluginTreeShaking(consumer) {
  const entry = join(consumer, 'plugin-entry.mjs')
  writeFileSync(
    entry,
    `
    import { usePlugin } from 'ramisjs/plugins'
    import { selected } from './plugin-descriptors.mjs'
    globalThis.readPlugin = () => usePlugin(selected)
  `,
  )
  writeFileSync(
    join(consumer, 'plugin-descriptors.mjs'),
    `
    export const selected = { id: 'selected', load: () => import('./selected-plugin.mjs') }
    export const unused = { id: 'unused', load: () => import('./unused-plugin.mjs') }
  `,
  )
  writeFileSync(
    join(consumer, 'selected-plugin.mjs'),
    'export const marker = "selected"',
  )
  writeFileSync(
    join(consumer, 'unused-plugin.mjs'),
    'export const marker = "unused"',
  )

  const { output } = await build({
    root: consumer,
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      rolldownOptions: { input: entry, external: ['react'] },
    },
  })
  const emitted = output.map((chunk) => chunk.fileName)
  assert.ok(emitted.some((name) => name.includes('selected-plugin')))
  assert.ok(emitted.every((name) => !name.includes('unused-plugin')))
  assert.ok(
    output.every((chunk) => !chunk.fileName.includes('render-')),
    'Unused Math renderer was bundled',
  )
  log('  Vite omitted unused plugin implementations including Math')

  writeFileSync(
    entry,
    `import { Math } from 'ramisjs/plugins'; globalThis.math = Math`,
  )
  const mathBuild = await build({
    root: consumer,
    configFile: false,
    logLevel: 'silent',
    build: {
      // Check every packaged font URL, including fonts small enough to inline.
      assetsInlineLimit: 0,
      write: false,
      rolldownOptions: { input: entry, external: ['react'] },
    },
  })
  assert.ok(
    mathBuild.output.some((chunk) => chunk.fileName.includes('render-')),
    'Selected Math renderer is missing',
  )
  assert.equal(
    mathBuild.output.filter((chunk) => chunk.fileName.includes('render-'))
      .length,
    1,
    'Math selection bundled another renderer',
  )
  const mathRenderer = mathBuild.output.find((chunk) =>
    chunk.fileName.includes('render-'),
  )
  const fontUrls = [...mathRenderer.code.matchAll(/KaTeX_[^"'/]+\.woff2/g)]
  assert.ok(
    fontUrls.length > 0,
    'Math renderer must reference local WOFF2 assets',
  )
  for (const [url] of fontUrls)
    assert.ok(
      mathBuild.output.some((asset) => asset.fileName.endsWith(`/${url}`)),
      `Missing bundled Math font: ${url}`,
    )
  assert.ok(
    !mathRenderer.code.includes('data:font/woff2'),
    'Unexpected inlined Math font',
  )
  log(
    '  Vite emitted Math alone in a separate lazy chunk with local WOFF2 assets',
  )

  writeFileSync(
    entry,
    `import { Markdown, MarkdownSlides } from 'ramisjs/plugins'; globalThis.markdown = [Markdown, MarkdownSlides]`,
  )
  const markdownBuild = await build({
    root: consumer,
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      rolldownOptions: { input: entry, external: ['react'] },
    },
  })
  assert.equal(
    markdownBuild.output.filter((chunk) => chunk.fileName.includes('render-'))
      .length,
    1,
    'Markdown must emit only its own lazy renderer',
  )
  log('  Vite emitted Markdown alone in a separate lazy chunk')

  writeFileSync(
    entry,
    `import { Highlight } from 'ramisjs/plugins'; globalThis.highlight = Highlight`,
  )
  const highlightBuild = await build({
    root: consumer,
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      rolldownOptions: { input: entry, external: ['react'] },
    },
  })
  assert.ok(
    highlightBuild.output.some((chunk) =>
      chunk.fileName.includes('typescript-'),
    ),
    'Highlight language chunk is missing',
  )
  assert.ok(
    highlightBuild.output.some((chunk) =>
      chunk.fileName.includes('github-dark-'),
    ),
    'Highlight theme chunk is missing',
  )
  assert.equal(
    highlightBuild.output.filter((chunk) => chunk.fileName.includes('render-'))
      .length,
    1,
    'Highlight must emit only its own lazy renderer',
  )
  assert.ok(
    output.every((chunk) => !chunk.fileName.includes('typescript-')),
    'Unused Highlight language was bundled',
  )
  log(
    '  Vite omitted unused Highlight and emitted its renderer, themes and languages lazily when selected',
  )
}

function versionOf(modules, name) {
  return JSON.parse(readFileSync(join(modules, name, 'package.json'), 'utf8'))
    .version
}

function checkLegacyAutomaticJsx(consumer, compilerOptions, declarations) {
  writeFileSync(
    join(consumer, 'jsx-control.tsx'),
    "import type { ReactElement } from 'react'\nexport const element: ReactElement = <div />\n",
  )
  for (const [fixture, files] of [
    ['jsx-control.tsx', []],
    ['consumer.tsx', declarations],
  ]) {
    writeFileSync(
      join(consumer, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          ...compilerOptions,
          module: 'NodeNext',
          moduleResolution: 'NodeNext',
        },
        files: [fixture, ...files],
      }),
    )
    const result = spawnSync(execPath, [tsc, '--pretty', 'false'], {
      cwd: consumer,
      encoding: 'utf8',
    })
    if (result.error) throw result.error
    assert.equal(result.status, 2, result.stdout + result.stderr)
    assert.equal(result.stderr, '')
    const diagnostics = result.stdout
      .split('\n')
      .filter((line) => /error TS\d+/.test(line))
    assert.equal(diagnostics.length, 1, result.stdout)
    assert.match(
      diagnostics[0],
      /^\S+\.tsx\(\d+,\d+\): error TS7016: Could not find a declaration file for module 'react\/jsx-runtime'/,
    )
  }
  log(
    '  NodeNext automatic JSX reproduced the upstream react/jsx-runtime error in the React-only control and the packed consumer',
  )
}

function checkConsumer(consumer, legacyReactTypes = false) {
  const modules = join(consumer, 'node_modules')
  const dist = 'node_modules/ramisjs/dist'
  const declarations = readdirSync(join(consumer, dist), {
    recursive: true,
  })
    .filter((file) => file.endsWith('.d.ts'))
    .map((file) => join(dist, file))
  for (const fixture of ['consumer.tsx', 'packed-hydration.mjs'])
    copyFileSync(
      join(root, 'scripts', 'fixtures', fixture),
      join(consumer, fixture),
    )
  const compilerOptions = {
    strict: true,
    target: 'ES2023',
    jsx: 'react-jsx',
    noEmit: true,
    noUncheckedSideEffectImports: true,
    types: ['react', 'react-dom'],
  }

  const versions = ['react', 'react-dom', '@types/react', '@types/react-dom']
    .map((name) => `${name}@${versionOf(modules, name)}`)
    .join(', ')
  log(versions)
  for (const [resolution, module] of resolutions) {
    const jsx =
      legacyReactTypes && resolution === 'NodeNext' ? 'react' : 'react-jsx'
    writeFileSync(
      join(consumer, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          ...compilerOptions,
          jsx,
          module,
          moduleResolution: resolution,
        },
        files: ['consumer.tsx', ...declarations],
      }),
    )
    execFileSync(execPath, [tsc], {
      cwd: consumer,
      stdio: 'inherit',
    })
    log(`  ${resolution} passed (all packed declarations, jsx=${jsx})`)
  }
  if (legacyReactTypes)
    checkLegacyAutomaticJsx(consumer, compilerOptions, declarations)

  const hydration = spawnSync(execPath, ['packed-hydration.mjs'], {
    cwd: consumer,
    encoding: 'utf8',
    env: { ...env, NODE_ENV: 'development' },
    timeout: 15000,
  })
  if (hydration.error) throw hydration.error
  assert.equal(
    hydration.stderr,
    '',
    'Packed SSR or hydration emitted diagnostics',
  )
  assert.equal(hydration.status, 0)
  log('  Development SSR and hydration passed')
}

try {
  // The consumer checks need a real archive even during a dry run of the
  // outer pack. Skip lifecycle scripts to avoid re-entering prepack.
  const [{ filename, files }] = JSON.parse(
    execFileSync(
      execPath,
      [
        npm,
        'pack',
        '--json',
        '--ignore-scripts',
        '--no-dry-run',
        '--cache',
        join(workspace, 'npm-cache'),
        '--pack-destination',
        workspace,
      ],
      { cwd: root, encoding: 'utf8' },
    ),
  )
  checkPackedTargets(files)
  const archive = join(workspace, filename)

  if (checkMatrix) {
    const versions = [
      ['18.0.0', '18.0.0', '18.0.0', '0.16.8'],
      ['18.0.0', '18.3.33', '18.3.7'],
      ['18.3.1', '18.3.33', '18.3.7'],
      ['19.0.0', '19.0.0', '19.0.0'],
      ['19', '19', '19'],
    ]
    for (const [
      index,
      [react, types, domTypes, schedulerTypes],
    ] of versions.entries()) {
      const consumer = join(workspace, `consumer-${index}`)
      mkdirSync(consumer)
      writeFileSync(
        join(consumer, 'package.json'),
        JSON.stringify({
          private: true,
          type: 'module',
          dependencies: {
            ramisjs: `file:${archive}`,
            react,
            'react-dom': react,
            '@types/react': types,
            '@types/react-dom': domTypes,
            // Legacy React typings refer to the tracing declarations removed in newer releases.
            ...(schedulerTypes && { '@types/scheduler': schedulerTypes }),
            jsdom: versionOf(installed, 'jsdom'),
          },
        }),
      )
      execFileSync(
        execPath,
        [npm, 'install', '--ignore-scripts', '--no-audit', '--no-fund'],
        {
          cwd: consumer,
          stdio: 'inherit',
        },
      )
      checkConsumer(consumer, types === '18.0.0')
      if (index === 0) await checkPluginTreeShaking(consumer)
    }
  } else {
    // Keep the default CI check offline using the workspace's locked dependencies.
    const modules = join(workspace, 'node_modules')
    const packageDir = join(modules, 'ramisjs')
    mkdirSync(packageDir, { recursive: true })
    execFileSync('tar', ['-xzf', archive, '--strip-components', '1'], {
      cwd: packageDir,
    })
    writeFileSync(
      join(workspace, 'package.json'),
      JSON.stringify({ type: 'module' }),
    )
    mkdirSync(join(modules, '@types'))
    for (const dependency of [
      '@types/react',
      '@types/react-dom',
      'embla-carousel-autoplay',
      'embla-carousel-react',
      'jsdom',
      'lucide-react',
      'react',
      'react-dom',
      'reveal.js',
    ])
      symlinkSync(
        join(installed, dependency),
        join(modules, dependency),
        'junction',
      )
    checkConsumer(workspace)
    await checkPluginTreeShaking(workspace)
  }
} finally {
  rmSync(workspace, { recursive: true, force: true })
}
