// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  renderHook,
  waitFor,
  within,
} from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { Presentation, Slide, usePresentation } from '../src'
import type { PresentationProps } from '../src'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function Probe() {
  const {
    isReady,
    currentIndex,
    currentSlide,
    totalSlides,
    slides,
    canNext,
    canPrevious,
    isFullscreen,
  } = usePresentation()
  return (
    <output>
      {isReady ? 'ready' : 'loading'} {currentIndex}/{totalSlides}{' '}
      {currentSlide?.id} {currentSlide?.title}{' '}
      {slides.map((slide) => slide.title).join(',')} {canPrevious && 'prev'}{' '}
      {canNext && 'next'} {isFullscreen && 'full'}
    </output>
  )
}

function Deck({ start = 0 }) {
  return (
    <Presentation initialSlide={start}>
      <Slide title="A" id="a">
        <Probe />
        <input />
        <textarea />
        <select />
        <div contentEditable suppressContentEditableWarning>
          <span>edit</span>
        </div>
        <button onKeyDown={(e) => e.preventDefault()}>consume</button>
      </Slide>
      <Slide title="B" id="b" />
      <Slide title="C" id="c" />
    </Presentation>
  )
}

async function mount(start = 0) {
  const view = render(
    <StrictMode>
      <Deck start={start} />
    </StrictMode>,
  )
  const output = view.container.querySelector('output')!
  await waitFor(() => expect(output).toHaveTextContent('ready'))
  const root = view.container.firstElementChild!
  return { ...view, root, output }
}

test('StrictMode releases each native deck when unmounted and remounted', async () => {
  const added = vi.spyOn(window, 'addEventListener')
  const removed = vi.spyOn(window, 'removeEventListener')
  const layouts = () =>
    added.mock.calls
      .filter(([type]) => type === 'load')
      .map(([, layout]) => layout)
  const first = await mount(1)
  expect(layouts()).toHaveLength(1)
  const viewport = first.root.querySelector('.ramis-viewport')!
  first.unmount()
  expect(removed).toHaveBeenCalledWith('load', layouts()[0], false)
  expect(viewport.hasAttribute('data-ramis-deck')).toBe(false)
  expect(viewport.querySelector('.backgrounds')).toBeNull()

  const second = await mount(2)
  expect(second.output).toHaveTextContent('ready 2/3')
  expect(layouts()).toHaveLength(2)
  expect(removed).not.toHaveBeenCalledWith('load', layouts()[1], false)
  second.unmount()
  expect(removed).toHaveBeenCalledWith('load', layouts()[1], false)
})

test('reads slide metadata and follows the focused presentation only', async () => {
  const a = await mount(1)
  const b = await mount()
  expect(a.output).toHaveTextContent('1/3 b B A,B,C prev next')
  expect(b.output).toHaveTextContent('0/3 a A A,B,C next')
  for (const [key, index] of [
    ['PageDown', 2],
    ['PageUp', 1],
    ['ArrowLeft', 0],
    ['End', 2],
    ['Home', 0],
    ['ArrowRight', 1],
  ] as const) {
    expect(fireEvent.keyDown(a.root, { key })).toBe(false)
    expect(a.output).toHaveTextContent(`${index}/3`)
  }
  expect(b.output).toHaveTextContent('0/3')
  expect(fireEvent.keyDown(b.root, { key: 'ArrowLeft' })).toBe(true)
})

test('editable and consumed events, modifiers and unrelated keys are left alone', async () => {
  const { root, output } = await mount()
  for (const target of root
    .querySelector('#a')!
    .querySelectorAll('input,textarea,select,span,button')) {
    fireEvent.keyDown(target, { key: 'End' })
  }
  for (const modifier of ['ctrlKey', 'metaKey', 'altKey']) {
    expect(fireEvent.keyDown(root, { key: 'End', [modifier]: true })).toBe(true)
  }
  expect(fireEvent.keyDown(root, { key: 'Escape' })).toBe(true)
  expect(output).toHaveTextContent('0/3')
})

test('fullscreen follows browser events, ignores repeats and leaves other elements alone', async () => {
  const { root, output } = await mount()
  const enter = vi.fn().mockResolvedValue(undefined)
  const exit = vi.fn().mockResolvedValue(undefined)
  Object.assign(root, { requestFullscreen: enter })
  const change = (element: Element | null) => {
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      value: element,
    })
    fireEvent(document, new Event('fullscreenchange'))
  }
  Object.defineProperties(document, {
    fullscreenEnabled: { configurable: true, value: true },
    exitFullscreen: { configurable: true, value: exit },
  })
  try {
    fireEvent.keyDown(root, { key: 'f', repeat: true })
    fireEvent.keyDown(root, { key: 'f' })
    expect(enter).toHaveBeenCalledTimes(1)
    expect(output).not.toHaveTextContent('full')
    change(root)
    expect(output).toHaveTextContent('full')
    fireEvent.keyDown(root, { key: 'F' })
    expect(exit).toHaveBeenCalledTimes(1)
    change(null)
    expect(output).not.toHaveTextContent('full')
    change(document.body)
    fireEvent.keyDown(root, { key: 'f' })
    expect(exit).toHaveBeenCalledTimes(1)
    expect(enter).toHaveBeenCalledTimes(1)
  } finally {
    for (const name of [
      'fullscreenEnabled',
      'exitFullscreen',
      'fullscreenElement',
    ])
      Reflect.deleteProperty(document, name)
  }
})

test('disconnects observers and unregisters fullscreen listeners on unmount', async () => {
  const disconnect = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn()
      disconnect = disconnect
    },
  )
  const add = vi.spyOn(document, 'addEventListener')
  const remove = vi.spyOn(document, 'removeEventListener')
  const { unmount } = await mount()
  disconnect.mockClear()
  unmount()
  expect(disconnect).toHaveBeenCalledOnce()
  const listeners = add.mock.calls.filter(
    ([name]) => name === 'fullscreenchange',
  )
  expect(listeners.length).toBeGreaterThan(0)
  for (const [, listener] of listeners)
    expect(remove).toHaveBeenCalledWith('fullscreenchange', listener)
})

test('the hook requires a presentation', () => {
  expect(() => renderHook(() => usePresentation())).toThrow(
    'usePresentation must be used inside',
  )
})

test('navigation defaults to instant even when URL parameters request animations', async () => {
  const url = window.location.href
  try {
    history.replaceState(
      null,
      '',
      '?transition=slide&backgroundTransition=fade',
    )
    const { root, output } = await mount()
    const viewport = root.querySelector('.ramis-viewport')
    expect(viewport).toHaveClass('none')
    expect(viewport).not.toHaveClass('slide')
    expect(viewport).not.toHaveClass('fade')
    expect(viewport).toHaveAttribute('data-background-transition', 'fade')
    fireEvent.keyDown(root, { key: 'ArrowRight' })
    expect(output).toHaveTextContent('1/3 b B')
  } finally {
    history.replaceState(null, '', url)
  }
})

function IndicatorDeck(
  props: Pick<PresentationProps, 'slideNumber' | 'progress'>,
) {
  return (
    <Presentation {...props}>
      <Slide title="A">
        <Probe />
      </Slide>
      <Slide title="B" />
      <Slide title="C" />
    </Presentation>
  )
}

test('numbering and progress default to disabled even if requested by the URL', async () => {
  const url = window.location.href
  try {
    history.replaceState(null, '', '?slideNumber=c/t&progress=true')
    const { container } = render(<IndicatorDeck />)
    await waitFor(() =>
      expect(container.querySelector('output')).toHaveTextContent('ready 0/3'),
    )
    expect(container.querySelector('.slide-number')).toHaveStyle({
      display: 'none',
    })
    expect(container.querySelector('.progress')).toHaveStyle({
      display: 'none',
    })
  } finally {
    history.replaceState(null, '', url)
  }
})

test.each([
  [true, '1', '3'],
  ['c', '1', '3'],
  ['c/t', '1 / 3', '3 / 3'],
  ['h.v', '1', '3'],
  ['h/v', '1', '3'],
] as const)(
  'uses the %s numbering format throughout the presentation',
  async (slideNumber, first, last) => {
    const { container } = render(<IndicatorDeck slideNumber={slideNumber} />)
    await waitFor(() =>
      expect(container.querySelector('output')).toHaveTextContent('ready 0/3'),
    )
    const number = container.querySelector('.slide-number')
    expect(number).toHaveStyle({ display: 'block' })
    expect(number).toHaveTextContent(first)
    expect(container.querySelector('.progress')).toHaveStyle({
      display: 'none',
    })
    fireEvent.keyDown(container.firstElementChild!, { key: 'End' })
    expect(number).toHaveTextContent(last)
    if (slideNumber !== 'c/t')
      expect(number?.querySelector('.slide-number-delimiter')).toBeNull()
  },
)

test('updates each deck independently without resetting the slide or toolbar counter', async () => {
  function Pair(props: Pick<PresentationProps, 'slideNumber' | 'progress'>) {
    return (
      <>
        <IndicatorDeck {...props} />
        <IndicatorDeck progress />
      </>
    )
  }

  const { container, rerender } = render(<Pair slideNumber="c/t" />)
  const [first, second] = container.querySelectorAll<HTMLDivElement>(
    ':scope > .ramis-root',
  )
  await waitFor(() => {
    for (const root of [first, second])
      expect(root).toHaveAttribute('aria-busy', 'false')
  })
  const number = first.querySelector('.slide-number')
  const progress = first.querySelector('.progress')
  const firstControls = within(first)
  fireEvent.click(
    firstControls.getByRole('button', {
      name: 'Edit slide number, current slide 1',
    }),
  )
  const input = within(first).getByRole('textbox')
  fireEvent.change(input, { target: { value: '2' } })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(number).toHaveTextContent('2 / 3')
  const counter = firstControls.getByRole('button', {
    name: 'Edit slide number, current slide 2',
  })

  rerender(<Pair slideNumber="c" progress />)
  expect(first.querySelector('.slide-number')).toBe(number)
  expect(first.querySelector('.progress')).toBe(progress)
  expect(number).toHaveTextContent(/^2$/)
  expect(progress).toHaveStyle({ display: 'block' })
  expect(progress?.firstElementChild).toHaveStyle({ transform: 'scaleX(0.5)' })
  expect(
    firstControls.getByRole('button', {
      name: 'Edit slide number, current slide 2',
    }),
  ).toBe(counter)

  rerender(<Pair slideNumber={false} progress={false} />)
  expect(number).toHaveStyle({ display: 'none' })
  expect(progress).toHaveStyle({ display: 'none' })
  expect(first.querySelector('output')).toHaveTextContent('ready 1/3')
  expect(second.querySelector('.slide-number')).toHaveStyle({ display: 'none' })
  expect(second.querySelector('.progress')).toHaveStyle({ display: 'block' })
  expect(second.querySelector('output')).toHaveTextContent('ready 0/3')
})

test('reconfigures the same container without leaving old transitions or listeners', async () => {
  const { rerender, container } = render(
    <Presentation transition="slide">
      <Slide>
        <Probe />
      </Slide>
      <Slide />
    </Presentation>,
  )
  const viewport = container.querySelector('.ramis-viewport')!
  await waitFor(() => expect(viewport).toHaveClass('ready', 'slide'))
  rerender(
    <Presentation transition="fade" aspectRatio="9:16" initialSlide={1}>
      <Slide>
        <Probe />
      </Slide>
      <Slide />
    </Presentation>,
  )
  await waitFor(() =>
    expect(container.querySelector('output')).toHaveTextContent('ready 1/2'),
  )
  expect(viewport).toHaveClass('ready', 'fade')
  expect(viewport).not.toHaveClass('slide')
  expect(viewport.querySelectorAll('.controls')).toHaveLength(1)
  rerender(
    <Presentation>
      <Slide>
        <Probe />
      </Slide>
    </Presentation>,
  )
  await waitFor(() =>
    expect(container.querySelector('output')).toHaveTextContent('ready 0/1'),
  )
})

test('unsupported and rejected fullscreen requests leave presentation state unchanged', async () => {
  const { root, output } = await mount()
  expect(fireEvent.keyDown(root, { key: 'f' })).toBe(true)
  const enter = vi.fn().mockRejectedValue(new Error('Denied'))
  Object.assign(root, { requestFullscreen: enter })
  fireEvent.keyDown(root, { key: 'f' })
  expect(enter).toHaveBeenCalledOnce()
  expect(output).not.toHaveTextContent('full')
})
