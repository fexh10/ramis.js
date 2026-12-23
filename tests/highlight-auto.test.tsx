// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, expect, test } from 'vitest'
import { Presentation, Slide, SlideGroup, presentationThemes } from '../src'
import { Code, createHighlight, Highlight } from '../src/plugins'
import { resolveAutoTheme } from '../src/highlight/autoTheme'

afterEach(() => cleanup())

test('composites transparent colors and uses a light fallback for media', () => {
  const viewport = document.createElement('div')
  viewport.innerHTML =
    '<div class="ramis-canvas"><section data-ramis-slide><div></div></section></div><div class="backgrounds"><div><div class="slide-background-content"></div></div></div>'
  document.body.append(viewport)
  const source = viewport.querySelector<HTMLElement>('section > div')!
  const background = viewport.querySelector<HTMLElement>('.backgrounds > div')!
  expect(resolveAutoTheme(source)).toBe('github')
  background.style.backgroundColor = 'black'
  expect(resolveAutoTheme(source)).toBe('github-dark')
  source.style.backgroundColor = 'rgba(255,255,255,0.9)'
  expect(resolveAutoTheme(source)).toBe('github')
  source.style.backgroundColor = 'rgba(255,255,255,0.1)'
  expect(resolveAutoTheme(source)).toBe('github-dark')
  source.style.backgroundColor = 'transparent'
  background.style.backgroundImage = 'linear-gradient(black, white)'
  expect(resolveAutoTheme(source)).toBe('github')
  background.style.backgroundImage = ''
  source.style.backgroundImage = 'url("/image.png")'
  expect(resolveAutoTheme(source)).toBe('github')
  source.style.backgroundColor = 'white'
  expect(resolveAutoTheme(source)).toBe('github')
  viewport.remove()
})

test('resolves defaults, theme presets, groups, consumer CSS and explicit overrides', async () => {
  const css = document.createElement('style')
  css.textContent =
    '.dark-slide { background-color: rgb(0, 0, 0); } .light-slide { background-color: rgb(255, 255, 255); }'
  document.head.append(css)
  const explicit = createHighlight({ theme: 'monokai' })
  const slide = (className: string) => (
    <StrictMode>
      <>
        <Presentation
          plugins={[Highlight]}
          slideDefaults={{ background: { color: '#111111' } }}
        >
          <Slide id="default">
            <Code>{'default'}</Code>
          </Slide>
          <SlideGroup background={{ color: '#fff' }}>
            <Slide id="group">
              <Code>{'group'}</Code>
            </Slide>
          </SlideGroup>
          <Slide id="css" className={className}>
            <Code>{'css'}</Code>
          </Slide>
          <Slide id="transparent" background={null}>
            <Code>{'transparent'}</Code>
          </Slide>
        </Presentation>
        <Presentation
          plugins={[Highlight]}
          presentationTheme={presentationThemes.midnight}
        >
          <Slide id="preset">
            <Code>{'preset'}</Code>
          </Slide>
        </Presentation>
        <Presentation plugins={[explicit]}>
          <Slide id="explicit" background={{ color: '#fff' }}>
            <Code>{'explicit'}</Code>
          </Slide>
        </Presentation>
      </>
    </StrictMode>
  )
  const view = render(slide('light-slide'))
  const pre = (id: string) => view.container.querySelector(`#${id} pre`)
  await waitFor(() => {
    expect(pre('default')).toHaveAttribute(
      'data-ramis-code-theme',
      'github-dark',
    )
    expect(pre('group')).toHaveAttribute('data-ramis-code-theme', 'github')
    expect(pre('css')).toHaveAttribute('data-ramis-code-theme', 'github')
    expect(pre('transparent')).toHaveAttribute(
      'data-ramis-code-theme',
      'github',
    )
    expect(pre('preset')).toHaveAttribute(
      'data-ramis-code-theme',
      'github-dark',
    )
    expect(pre('explicit')).toHaveAttribute('data-ramis-code-theme', 'monokai')
  })
  view.rerender(slide('dark-slide'))
  await waitFor(() =>
    expect(pre('css')).toHaveAttribute('data-ramis-code-theme', 'github-dark'),
  )
  css.textContent = '.dark-slide { background-color: white; }'
  await waitFor(() =>
    expect(pre('css')).toHaveAttribute('data-ramis-code-theme', 'github'),
  )
  const root = view.container.querySelector<HTMLElement>('.ramis-root')!
  root.setAttribute('data-ramis-theme', 'light')
  await waitFor(() =>
    expect(pre('transparent')).toHaveAttribute(
      'data-ramis-code-theme',
      'github',
    ),
  )
  root.setAttribute('data-ramis-theme', 'dark')
  await waitFor(() =>
    expect(pre('transparent')).toHaveAttribute(
      'data-ramis-code-theme',
      'github',
    ),
  )
  view.unmount()
  css.remove()
  expect(document.querySelectorAll('style[data-ramis-highlight]')).toHaveLength(
    0,
  )
})
