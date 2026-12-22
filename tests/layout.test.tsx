// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import { StrictMode } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, expect, test, vi } from 'vitest'
import { Fragment, Presentation, Slide } from '../src'
import type { SlideProps } from '../src'

afterEach(cleanup)

test.each([
  ['left', 'top', 'flex-start'],
  ['center', 'center', 'center'],
  ['right', 'bottom', 'flex-end'],
  ['stretch', 'space-between', 'space-between'],
  ['stretch', 'space-around', 'space-around'],
  ['stretch', 'space-evenly', 'space-evenly'],
] satisfies [SlideProps['align'], SlideProps['valign'], string][])(
  'applies %s and %s on the existing content element',
  (align, valign, justify) => {
    const { container } = render(
      <Slide align={align} valign={valign} padding={80} gap="calc(1em + 2px)">
        <h2>Introduction</h2>
      </Slide>,
    )
    const content = container.querySelector('section > div') as HTMLElement
    expect(content).toHaveAttribute('data-ramis-layout', align)
    expect(content.style.getPropertyValue('--ramis-slide-layout-justify')).toBe(
      justify,
    )
    expect(content.style.getPropertyValue('--ramis-slide-layout-padding')).toBe(
      '80px',
    )
    expect(content.style.getPropertyValue('--ramis-slide-layout-gap')).toBe(
      'calc(1em + 2px)',
    )
    expect(content.firstElementChild).toHaveTextContent('Introduction')
    expect(content.style.textAlign).toBe('')
  },
)

test('preserves custom styles as layout props are added and removed', () => {
  const style = {
    display: 'grid',
    padding: 5,
    gap: 8,
    textAlign: 'right',
  } as const
  const expectedStyle = { ...style, padding: '5px', gap: '8px' }
  const { container, rerender } = render(
    <Slide className="custom" style={style} />,
  )
  const content = container.querySelector<HTMLElement>('.custom')!
  expect(content).not.toHaveAttribute('data-ramis-layout')
  expect(content).toHaveStyle(expectedStyle)

  rerender(
    <Slide
      className="custom"
      style={style}
      padding="4% 2rem"
      gap={24}
      textAlign="center"
    />,
  )
  expect(container.querySelector('.custom')).toBe(content)
  expect(content).toHaveAttribute('data-ramis-layout', 'stretch')
  expect(content.style.getPropertyValue('--ramis-slide-layout-padding')).toBe(
    '4% 2rem',
  )
  expect(content.style.getPropertyValue('--ramis-slide-layout-gap')).toBe(
    '24px',
  )
  expect(content).toHaveStyle(expectedStyle)

  rerender(<Slide className="custom" align="right" />)
  expect(content.style.getPropertyValue('--ramis-slide-layout-padding')).toBe(
    '0px',
  )
  expect(content.style.getPropertyValue('--ramis-slide-layout-gap')).toBe('0px')

  rerender(<Slide className="custom" textAlign="center" />)
  expect(content).not.toHaveAttribute('data-ramis-layout')
  expect(content).toHaveStyle({ textAlign: 'center' })
  expect(content.style.getPropertyValue('--ramis-slide-layout-gap')).toBe('')
})

test('keeps logical dimensions and navigation across full-page and fullscreen transitions in StrictMode', async () => {
  function Pair({ fullPage = false }: { fullPage?: boolean }) {
    return (
      <StrictMode>
        <div style={{ width: 640, height: 480 }}>
          <Presentation slideNumber="c/t">
            <Slide title="Legacy" />
          </Presentation>
          <Presentation fullPage={fullPage} aspectRatio="4:3" slideNumber="c/t">
            <Slide title="First" padding={80}>
              <Fragment>Reveal me</Fragment>
            </Slide>
            <Slide title="Second" valign="bottom" />
          </Presentation>
        </div>
      </StrictMode>
    )
  }

  const { container, rerender } = render(<Pair />)
  const [embedded, deck] =
    container.querySelectorAll<HTMLElement>('.ramis-root')
  await waitFor(() => expect(deck).toHaveAttribute('aria-busy', 'false'))
  await waitFor(() => expect(embedded).toHaveAttribute('aria-busy', 'false'))
  const embeddedCanvas = embedded.querySelector('.ramis-canvas')
  const canvas = deck.querySelector('.ramis-canvas')
  expect(embeddedCanvas).toHaveStyle({ width: '1920px', height: '1080px' })
  expect(canvas).toHaveStyle({ width: '1440px', height: '1080px' })
  const first = canvas?.firstElementChild
  expect(first).toHaveClass('present')
  const fragment = first?.querySelector('.fragment')
  fireEvent.keyDown(deck, { key: 'ArrowRight' })
  expect(fragment).toHaveClass('visible')

  rerender(<Pair fullPage />)
  expect(deck).toHaveAttribute('data-ramis-full-page')
  expect(embedded).not.toHaveAttribute('data-ramis-full-page')
  expect(deck).not.toHaveAttribute('data-fullscreen')
  expect(canvas?.firstElementChild).toBe(first)
  expect(fragment).toHaveClass('visible')

  function changeFullscreen(element: Element | null) {
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      value: element,
    })
    fireEvent(document, new Event('fullscreenchange'))
  }
  try {
    changeFullscreen(deck)
    expect(deck).toHaveAttribute('data-fullscreen')
    expect(embedded).not.toHaveAttribute('data-fullscreen')
    fireEvent.keyDown(deck, { key: 'ArrowRight' })
    expect(canvas?.lastElementChild).toHaveClass('present')
    expect(deck.querySelector('.slide-number')).toHaveTextContent('2 / 2')
    expect(embedded.querySelector('.slide-number')).toHaveTextContent('1 / 1')
    changeFullscreen(null)
    expect(deck).not.toHaveAttribute('data-fullscreen')
    expect(deck).toHaveAttribute('data-ramis-full-page')
    rerender(<Pair />)
    expect(deck).not.toHaveAttribute('data-ramis-full-page')
    expect(canvas?.lastElementChild).toHaveClass('present')
  } finally {
    Reflect.deleteProperty(document, 'fullscreenElement')
  }
})

test('hydrates full-page layout without replacing the server slide or its layout styles', async () => {
  const element = (
    <Presentation fullPage showToolbar={false}>
      <Slide align="right" valign="space-around" padding="2rem" gap={16}>
        <h2>Server deck</h2>
      </Slide>
    </Presentation>
  )
  const container = document.createElement('div')
  container.innerHTML = renderToString(element)
  document.body.append(container)
  const content = container.querySelector('[data-ramis-layout]')
  expect(container.firstElementChild).toHaveAttribute('data-ramis-full-page')
  expect(content).toHaveAttribute('data-ramis-layout', 'right')
  const onRecoverableError = vi.fn()
  const root = hydrateRoot(container, element, { onRecoverableError })
  try {
    await waitFor(() =>
      expect(container.firstElementChild).toHaveAttribute('aria-busy', 'false'),
    )
    expect(container.querySelector('.present > div')).toBe(content)
    expect(onRecoverableError).not.toHaveBeenCalled()
  } finally {
    act(() => root.unmount())
    container.remove()
  }
})
