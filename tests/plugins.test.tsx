// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { StrictMode, useEffect, useState } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { Fragment, Presentation, Slide, usePresentation } from '../src'
import { RevealAdapter } from '../src/adapters/RevealAdapter'
import { usePlugin } from '../src/plugins'
import type { RamisPlugin, RamisPluginContext } from '../src/plugins'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

test('loads once per deck under StrictMode, with typed instances stable across engine resets', async () => {
  let sequence = 0
  const dispose = vi.fn()
  const load = vi.fn(() => {
    const count = ++sequence
    return { count, initialize() {}, dispose: () => dispose(count) }
  })
  const plugin = { id: 'counter', load } satisfies RamisPlugin
  const other = {
    id: 'other',
    load: vi.fn(() => ({ initialize() {} })),
  } satisfies RamisPlugin

  function ReadValue() {
    const instance = usePlugin(plugin)
    return <p>{instance?.count.toFixed() ?? 'No instance'}</p>
  }

  function Decks({ rerendered = false }: { rerendered?: boolean }) {
    return (
      <StrictMode>
        <div data-testid="first">
          <Presentation
            aspectRatio={rerendered ? '4:3' : '16:9'}
            plugins={rerendered ? [other] : [plugin]}
          >
            <Slide>
              <ReadValue />
              <Presentation>
                <Slide>
                  <ReadValue />
                </Slide>
              </Presentation>
            </Slide>
          </Presentation>
        </div>
        <div data-testid="second">
          <Presentation plugins={[plugin]}>
            <Slide>
              <ReadValue />
            </Slide>
          </Presentation>
        </div>
      </StrictMode>
    )
  }

  const view = render(<Decks />)
  const first = within(screen.getByTestId('first'))
  const second = within(screen.getByTestId('second'))
  const [firstNumber, secondNumber] = await Promise.all([
    first.findByText(/^[12]$/, { selector: 'p' }),
    second.findByText(/^[12]$/, { selector: 'p' }),
  ])
  expect(firstNumber.textContent).not.toBe(secondNumber.textContent)
  expect(first.getByText('No instance')).toBeInTheDocument()
  expect(load).toHaveBeenCalledTimes(2)
  view.rerender(<Decks rerendered />)
  await waitFor(() =>
    expect(firstNumber.closest('.ramis-root')).toHaveAttribute(
      'aria-busy',
      'false',
    ),
  )
  expect(first.getByText(firstNumber.textContent!, { selector: 'p' })).toBe(
    firstNumber,
  )
  expect(other.load).not.toHaveBeenCalled()
  expect(dispose).not.toHaveBeenCalled()
  view.unmount()
  expect(dispose.mock.calls.flat().sort()).toEqual([1, 2])
})

test('loads independently and isolates registration, load, initialize and dispose failures', async () => {
  const cannotLoad = new Error('load failed')
  const cannotInitialize = new Error('initialize failed')
  const cannotDispose = new Error('dispose failed')
  const failedSignal = vi.fn()
  const duplicate = vi.fn(() => ({ initialize() {} }))
  const pending = deferred<void>()
  const plugins = [
    {
      id: 'load',
      load: async () => {
        throw cannotLoad
      },
    } satisfies RamisPlugin,
    {
      id: 'init',
      load: () => ({
        async initialize({ signal }: RamisPluginContext) {
          failedSignal(signal)
          throw cannotInitialize
        },
        async dispose() {
          throw cannotDispose
        },
      }),
    } satisfies RamisPlugin,
    { id: 'init', load: duplicate } satisfies RamisPlugin,
    {
      id: 'slow',
      load: () => ({ initialize: () => pending.promise }),
    } satisfies RamisPlugin,
  ]
  const good = {
    id: 'good',
    load: () => ({ initialize() {}, message: 'Successful plugin' }),
  } satisfies RamisPlugin
  const report = vi.fn()

  function Status() {
    const instance = usePlugin(good)
    const { isReady } = usePresentation()
    return <p>{isReady ? instance?.message : 'Deck preparing'}</p>
  }

  const view = render(
    <Presentation plugins={[...plugins, good]} onPluginError={report}>
      <Slide>
        <Status />
      </Slide>
    </Presentation>,
  )
  expect(await screen.findByText('Successful plugin')).toBeInTheDocument()
  await waitFor(() => expect(report).toHaveBeenCalledTimes(4))
  expect(report).toHaveBeenCalledWith(
    expect.objectContaining({ pluginId: 'init', phase: 'registration' }),
  )
  expect(report).toHaveBeenCalledWith({
    pluginId: 'load',
    phase: 'load',
    error: cannotLoad,
  })
  expect(report).toHaveBeenCalledWith({
    pluginId: 'init',
    phase: 'initialize',
    error: cannotInitialize,
  })
  expect(report).toHaveBeenCalledWith({
    pluginId: 'init',
    phase: 'dispose',
    error: cannotDispose,
  })
  expect(failedSignal.mock.calls[0][0].aborted).toBe(true)
  expect(duplicate).not.toHaveBeenCalled()
  view.unmount()
  pending.resolve()
})

test('aborts pending load and initialization and disposes each instance exactly once', async () => {
  const lateInstance = { initialize: vi.fn(), dispose: vi.fn() }
  const loading = deferred<typeof lateInstance>()
  const initializing = deferred<void>()
  const loadLater = vi.fn(() => loading.promise)
  const initializeLater = vi.fn<(context: RamisPluginContext) => Promise<void>>(
    () => initializing.promise,
  )
  const dispose = vi.fn()
  const report = vi.fn()
  const refresh = vi.spyOn(RevealAdapter.prototype, 'reconcileContent')
  const aborted = vi.fn()
  const loadPlugin = {
    id: 'load-later',
    load(signal) {
      loadLater()
      signal.addEventListener('abort', () => aborted())
      return loading.promise
    },
  } satisfies RamisPlugin
  const initPlugin = {
    id: 'init-later',
    load: () => ({ initialize: initializeLater, dispose }),
  } satisfies RamisPlugin
  const view = render(
    <Presentation plugins={[loadPlugin, initPlugin]} onPluginError={report}>
      <Slide>Hello</Slide>
    </Presentation>,
  )
  await waitFor(() => expect(initializeLater).toHaveBeenCalledOnce())
  expect(loadLater).toHaveBeenCalledOnce()
  const context = initializeLater.mock.calls[0][0]
  view.unmount()
  expect(aborted).toHaveBeenCalledOnce()
  expect(context.signal.aborted).toBe(true)
  expect(dispose).toHaveBeenCalledOnce()
  await act(async () => {
    context.invalidate()
    initializing.reject(new Error('aborted during initialization'))
    loading.resolve(lateInstance)
  })
  expect(lateInstance.dispose).toHaveBeenCalledOnce()
  expect(lateInstance.initialize).not.toHaveBeenCalled()
  expect(dispose).toHaveBeenCalledOnce()
  expect(refresh).not.toHaveBeenCalled()
  expect(report).not.toHaveBeenCalled()
})

test('reconciles committed slide and fragment changes and coalesces layout requests', async () => {
  const refresh = vi.spyOn(RevealAdapter.prototype, 'reconcileContent')
  const layout = vi.spyOn(RevealAdapter.prototype, 'layout')
  const initialize = vi.fn()
  const plugin = {
    id: 'content',
    load: () => {
      let context: RamisPluginContext
      return {
        initialize(next: RamisPluginContext) {
          context = next
          initialize(next)
        },
        refresh: () => context.invalidate(),
      }
    },
  } satisfies RamisPlugin

  function Content() {
    const instance = usePlugin(plugin)
    const [expanded, setExpanded] = useState(false)
    const { isReady, totalSlides, totalFragmentSteps, fragmentStep, next } =
      usePresentation()
    useEffect(() => {
      if (!expanded || !instance) return
      instance.refresh()
      instance.refresh()
    }, [expanded, instance])
    return (
      <>
        <Slide>
          <button
            disabled={!instance || !isReady}
            onClick={() => setExpanded(true)}
          >
            Add content
          </button>
          <button onClick={next}>Advance</button>
          <p>
            {totalSlides} slides, {fragmentStep}/{totalFragmentSteps} fragments
          </p>
          {expanded && <Fragment>New fragment</Fragment>}
        </Slide>
        {expanded && <Slide>New slide</Slide>}
      </>
    )
  }

  render(
    <Presentation plugins={[plugin]}>
      <Content />
    </Presentation>,
  )
  const button = screen.getByRole('button', { name: 'Add content' })
  await waitFor(() => expect(button).toBeEnabled())
  const active = button.closest('section')
  layout.mockClear()
  fireEvent.click(button)
  expect(await screen.findByText('2 slides, 0/1 fragments')).toBeInTheDocument()
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce())
  expect(layout).toHaveBeenCalled()
  expect(button.closest('section')).toBe(active)
  fireEvent.click(screen.getByRole('button', { name: 'Advance' }))
  expect(screen.getByText('2 slides, 1/1 fragments')).toBeInTheDocument()
  expect(screen.getByText('New fragment')).toHaveClass('visible')
  expect(initialize).toHaveBeenCalledOnce()
})
