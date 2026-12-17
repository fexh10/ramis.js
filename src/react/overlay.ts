import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { RefObject } from 'react'

interface ActivePanel {
  token: symbol
  root: HTMLElement
  trigger: HTMLElement
  index: number
}

export function useOverlayState(
  root: RefObject<HTMLElement | null>,
  index: number,
  toolbarVisible: boolean,
) {
  const registry = useRef(new Map<string, Set<symbol>>())
  const [active, setActive] = useState<ActivePanel | null>(null)
  const actions = useMemo(
    () => ({
      register(id: string, token: symbol) {
        const entries = registry.current.get(id) ?? new Set<symbol>()
        if (entries.size && import.meta.env.DEV)
          console.warn(
            `Ramis.js: duplicate DetailPanel id "${id}". The first mounted panel wins.`,
          )
        entries.add(token)
        registry.current.set(id, entries)
        return () => {
          entries.delete(token)
          if (!entries.size) registry.current.delete(id)
          setActive((current) => (current?.token === token ? null : current))
        }
      },
      close: () => setActive(null),
    }),
    [],
  )

  useLayoutEffect(() => {
    if (!active) return
    if (active.index !== index) actions.close()
  }, [active, index, actions])

  useLayoutEffect(() => {
    if (!active) return
    const background = active.root.querySelectorAll(
      ':scope > :is(.ramis-viewport,.ramis-toolbar)',
    )
    background.forEach((element) => element.setAttribute('inert', ''))
    return () =>
      background.forEach((element) => element.removeAttribute('inert'))
  }, [active, toolbarVisible])

  useLayoutEffect(() => {
    if (!active) return
    const { root, trigger } = active
    return () => {
      if (
        trigger.isConnected &&
        !trigger.closest('[inert],[hidden],[aria-hidden="true"]')
      )
        trigger.focus({ preventScroll: true })
      if (document.activeElement !== trigger)
        root.focus({ preventScroll: true })
    }
  }, [active])

  return useMemo(
    () => ({
      ...actions,
      active,
      open(id: string, trigger: HTMLElement) {
        const token = registry.current.get(id)?.values().next().value
        if (!token) {
          if (import.meta.env.DEV)
            console.warn(`Ramis.js: no DetailPanel registered for "${id}".`)
          return
        }
        if (root.current && !active)
          setActive({ token, root: root.current, trigger, index })
      },
    }),
    [actions, active, index, root],
  )
}

export const OverlayContext = createContext<ReturnType<
  typeof useOverlayState
> | null>(null)
export function useOverlay() {
  const overlay = useContext(OverlayContext)
  if (!overlay)
    throw new Error('InfoTrigger and DetailPanel require a <Presentation>.')
  return overlay
}
