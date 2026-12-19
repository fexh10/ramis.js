import { execFileSync } from 'node:child_process'
import { log } from 'node:console'
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { env, execPath } from 'node:process'
import { fileURLToPath, URL } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const npm = env.npm_execpath
if (!npm) throw new Error('Run this check with npm run test:package.')

const consumer = mkdtempSync(join(tmpdir(), 'ramisjs-consumer-'))
try {
  const [{ filename }] = JSON.parse(
    execFileSync(
      execPath,
      [
        npm,
        'pack',
        '--json',
        '--ignore-scripts',
        '--cache',
        join(consumer, 'npm-cache'),
        '--pack-destination',
        consumer,
      ],
      { cwd: root, encoding: 'utf8' },
    ),
  )
  const packageDir = join(consumer, 'node_modules', 'ramisjs')
  mkdirSync(packageDir, { recursive: true })
  execFileSync(
    'tar',
    ['-xzf', join(consumer, filename), '--strip-components', '1'],
    { cwd: packageDir },
  )

  // Use the installed React types without exposing the workspace to the consumer.
  const types = join(consumer, 'node_modules', '@types')
  mkdirSync(types)
  symlinkSync(
    join(root, 'node_modules', '@types', 'react'),
    join(types, 'react'),
    'junction',
  )
  copyFileSync(
    join(root, 'scripts', 'fixtures', 'consumer.tsx'),
    join(consumer, 'consumer.tsx'),
  )
  writeFileSync(
    join(consumer, 'package.json'),
    JSON.stringify({ type: 'module' }),
  )
  writeFileSync(
    join(consumer, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        target: 'ES2023',
        jsx: 'react-jsx',
        noEmit: true,
        noUncheckedSideEffectImports: true,
        types: [],
      },
      files: ['consumer.tsx'],
    }),
  )

  const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc')
  for (const [resolution, module] of [
    ['Bundler', 'ESNext'],
    ['NodeNext', 'NodeNext'],
  ]) {
    for (const skipLibCheck of ['false', 'true']) {
      execFileSync(
        execPath,
        [
          tsc,
          '--moduleResolution',
          resolution,
          '--module',
          module,
          '--skipLibCheck',
          skipLibCheck,
        ],
        { cwd: consumer, stdio: 'inherit' },
      )
      log(`${resolution} passed (skipLibCheck=${skipLibCheck})`)
    }
  }

  for (const dependency of [
    'embla-carousel-autoplay',
    'embla-carousel-react',
    'jsdom',
    'lucide-react',
    'react',
    'react-dom',
  ]) {
    symlinkSync(
      join(root, 'node_modules', dependency),
      join(consumer, 'node_modules', dependency),
      'junction',
    )
  }
  copyFileSync(
    join(root, 'scripts', 'fixtures', 'carousel-hydration.mjs'),
    join(consumer, 'carousel-hydration.mjs'),
  )
  execFileSync(execPath, ['carousel-hydration.mjs'], {
    cwd: consumer,
    stdio: 'inherit',
  })
  log('Packed Carousel SSR and hydration passed')
} finally {
  rmSync(consumer, { recursive: true, force: true })
}
