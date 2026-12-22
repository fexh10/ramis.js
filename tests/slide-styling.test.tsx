// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { hydrateRoot } from 'react-dom/client'
import { StrictMode } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import {
  Box,
  Column,
  Fragment,
  Grid,
  Presentation,
  presentationThemes,
  Slide,
  SlideGroup,
} from '../src'
import type { PresentationTypography } from '../src'

afterEach(cleanup)

function slide(container: HTMLElement, id: string) {
  return container.querySelector<HTMLElement>(`section#${id}`)!
}

function content(container: HTMLElement, id: string) {
  return slide(container, id).firstElementChild as HTMLElement
}

test('inherits individual slide defaults and resolves whole backgrounds in appearance order', () => {
  const { container } = render(
    <Presentation
      presentationTheme={{ background: { color: 'pink' } }}
      slideDefaults={{
        padding: 80,
        gap: '1em',
        align: 'left',
        valign: 'bottom',
        textAlign: 'right',
        background: { color: 'white' },
      }}
    >
      <Slide id="baseline" />
      <SlideGroup background={{ gradient: 'linear-gradient(black, white)' }}>
        <Slide id="group" />
        <Slide
          id="override"
          padding={0}
          align="center"
          valign="top"
          textAlign="left"
          background={null}
          style={{ gap: 12, textAlign: 'justify' }}
        />
      </SlideGroup>
    </Presentation>,
  )

  const baseline = content(container, 'baseline')
  expect(baseline).toHaveAttribute('data-ramis-layout', 'left')
  expect(baseline).toHaveStyle({
    '--ramis-slide-layout-padding': '80px',
    '--ramis-slide-layout-gap': '1em',
    '--ramis-slide-layout-justify': 'flex-end',
    '--ramis-slide-default-text-align': 'right',
  })
  expect(slide(container, 'baseline')).toHaveAttribute(
    'data-background-color',
    'white',
  )
  expect(slide(container, 'group')).toHaveAttribute(
    'data-background-gradient',
    'linear-gradient(black, white)',
  )
  expect(slide(container, 'group')).not.toHaveAttribute('data-background-color')
  expect(slide(container, 'override')).not.toHaveAttribute(
    'data-background-gradient',
  )
  const override = content(container, 'override')
  expect(override).toHaveAttribute('data-ramis-layout', 'center')
  expect(override).toHaveStyle({
    '--ramis-slide-layout-padding': '0px',
    '--ramis-slide-layout-justify': 'flex-start',
    '--ramis-slide-layout-gap': '1em',
    gap: '12px',
    textAlign: 'justify',
  })
})

test('uses typography over theme defaults and preserves nearer inline appearance and local resets', () => {
  const { container } = render(
    <Presentation
      presentationTheme={presentationThemes.academic}
      typography={{ color: 'navy', fontFamily: 'monospace' }}
      slideDefaults={{ textAlign: 'right' }}
    >
      <Slide
        id="typography"
        textAlign="left"
        style={{ textAlign: undefined }}
      />
      <SlideGroup color="purple">
        <Slide id="inline" style={{ fontFamily: 'serif' }} />
      </SlideGroup>
      <Slide id="theme" typography={null} />
    </Presentation>,
  )

  const wrapper = content(container, 'typography')
  expect(wrapper.style.color).toBe('')
  expect(wrapper.style.fontFamily).toBe('')
  expect(wrapper).toHaveStyle({
    '--ramis-typography-color': 'navy',
    '--ramis-typography-font-family': 'monospace',
    textAlign: 'left',
  })
  expect(content(container, 'inline').style.color).toBe('purple')
  expect(content(container, 'inline').style.fontFamily).toBe('serif')
  expect(content(container, 'theme').style.color).toBe('rgb(30, 41, 59)')
  expect(content(container, 'theme').style.fontFamily).toContain('Cambria')
})

test('merges typography field by field, clears settings locally, and keeps text-only defaults out of layout', () => {
  const typography: PresentationTypography = {
    fontSize: 44,
    fontWeight: 450,
    lineHeight: 1.4,
    h2: { fontSize: 72, color: 'purple', margin: 0 },
    p: { margin: '1em 0', lineHeight: 1.6 },
  }
  const { container } = render(
    <Presentation
      slideDefaults={{ textAlign: 'center' }}
      typography={typography}
    >
      <Slide
        id="merged"
        typography={{ h2: { color: 'navy' }, p: null, fontSize: '2rem' }}
      >
        <Column>
          <Grid columns={2}>
            <Box>
              <h2>Nested text</h2>
            </Box>
          </Grid>
        </Column>
      </Slide>
      <Slide id="cleared" typography={null} />
      <Slide id="inherited" />
    </Presentation>,
  )

  const merged = content(container, 'merged')
  expect(merged).toHaveAttribute('data-ramis-typography')
  expect(merged).not.toHaveAttribute('data-ramis-layout')
  expect(merged).toHaveAttribute('data-ramis-default-text-align')
  expect(merged).toHaveStyle({
    '--ramis-typography-font-size': '2rem',
    '--ramis-typography-font-weight': '450',
    '--ramis-typography-line-height': '1.4',
    '--ramis-typography-h2-font-size': '72px',
    '--ramis-typography-h2-color': 'navy',
    '--ramis-typography-h2-margin': '0px',
  })
  expect(merged.style.getPropertyValue('--ramis-typography-p-margin')).toBe('')
  expect(
    within(merged).getByText('Nested text').closest('[data-ramis-container]'),
  ).toBeInTheDocument()
  expect(content(container, 'cleared')).not.toHaveAttribute(
    'data-ramis-typography',
  )
  expect(content(container, 'inherited')).toHaveStyle({
    '--ramis-typography-font-size': '44px',
    '--ramis-typography-h2-color': 'purple',
    '--ramis-typography-p-margin': '1em 0',
  })
})

test('updates one deck without recreating slides, changing nav state, or styling another deck or host', async () => {
  function Pair({ styled }: { styled: boolean }) {
    return (
      <>
        <p data-host="">Outside both decks</p>
        <Presentation
          slideDefaults={
            styled ? { gap: 24, background: { color: 'white' } } : undefined
          }
          typography={
            styled ? { color: 'navy', p: { fontSize: 48 } } : undefined
          }
        >
          <Slide id="first" />
          <Slide id="second">
            <Fragment as="p">Fragment after navigation</Fragment>
          </Slide>
        </Presentation>
        <Presentation>
          <Slide id="independent">
            <p>Independent</p>
          </Slide>
        </Presentation>
      </>
    )
  }
  const { container, rerender } = render(<Pair styled={false} />)
  const [first, second] = container.querySelectorAll('.ramis-root')
  await waitFor(() => expect(first).toHaveAttribute('aria-busy', 'false'))
  await waitFor(() => expect(second).toHaveAttribute('aria-busy', 'false'))
  const wrapper = content(container, 'second')
  const fragment = within(wrapper).getByText('Fragment after navigation')
  fireEvent.keyDown(first, { key: 'ArrowRight' })
  fireEvent.keyDown(first, { key: 'ArrowRight' })
  expect(fragment).toHaveClass('visible')

  rerender(<Pair styled />)
  expect(content(container, 'second')).toBe(wrapper)
  expect(fragment).toHaveClass('visible')
  expect(wrapper).toHaveAttribute('data-ramis-typography')
  expect(wrapper).toHaveAttribute('data-ramis-layout')
  expect(slide(container, 'second')).toHaveAttribute(
    'data-background-color',
    'white',
  )
  expect(content(container, 'independent')).not.toHaveAttribute(
    'data-ramis-typography',
  )
  expect(content(container, 'independent')).not.toHaveAttribute(
    'data-ramis-layout',
  )
  expect(first).not.toHaveAttribute('data-ramis-typography')
  expect(container.querySelector('[data-host]')).not.toHaveAttribute('style')

  rerender(<Pair styled={false} />)
  expect(wrapper).not.toHaveAttribute('data-ramis-typography')
  expect(wrapper).not.toHaveAttribute('data-ramis-layout')
  expect(wrapper.style.getPropertyValue('--ramis-typography-p-font-size')).toBe(
    '',
  )
  expect(fragment).toHaveClass('visible')
})

test('hydrates styled nested slide content without replacing its elements', async () => {
  const element = (
    <StrictMode>
      <Presentation
        slideDefaults={{ padding: 64 }}
        typography={{ h2: { fontSize: 72 } }}
      >
        <Slide id="server">
          <Column>
            <Box>
              <h2>Server heading</h2>
            </Box>
          </Column>
        </Slide>
      </Presentation>
    </StrictMode>
  )
  const container = document.createElement('div')
  container.innerHTML = renderToString(element)
  document.body.append(container)
  const heading = container.querySelector('h2')
  expect(content(container, 'server')).toHaveStyle({
    '--ramis-typography-h2-font-size': '72px',
    '--ramis-slide-layout-padding': '64px',
  })
  const onRecoverableError = vi.fn()
  const root = hydrateRoot(container, element, { onRecoverableError })
  try {
    await waitFor(() =>
      expect(container.firstElementChild).toHaveAttribute('aria-busy', 'false'),
    )
    expect(container.querySelector('.present h2')).toBe(heading)
    expect(onRecoverableError).not.toHaveBeenCalled()
  } finally {
    act(() => root.unmount())
    container.remove()
  }
})
