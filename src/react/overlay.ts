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
  slide: HTMLElement | undefined
  parent?: ActivePanel
  parentTool?: 'pointer' | 'laser'
}

export function isOverlayOpen(active: ActivePanel | null, token: symbol) {
  for (let panel = active; panel; panel = panel.parent ?? null)
    if (panel.token === token) return true
  return false
}

export const OverlaySurfaceContext = createContext<symbol | null>(null)

export function useOverlayState(
  root: RefObject<HTMLElement | null>,
  slide: HTMLElement | undefined,
  laserActive: boolean,
) {
  const registry = useRef(new Map<string, Set<symbol>>())
  const [active, setActive] = useState<ActivePanel | null>(null)
  const [panelTool, setPanelTool] = useState<'pointer' | 'laser'>('pointer')
  const previous = useRef<ActivePanel | null>(null)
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
          setActive((current) =>
            isOverlayOpen(current, token) ? null : current,
          )
        }
      },
      closeCarousel(token: symbol) {
        setActive((current) => {
          if (!isOverlayOpen(current, token)) return current
          let panel = current!
          while (panel.token !== token) panel = panel.parent!
          return panel.parent ?? null
        })
      },
      closeAll: () => setActive(null),
    }),
    [],
  )

  useLayoutEffect(() => {
    if (active && active.slide !== slide) actions.closeAll()
  }, [active, slide, actions])

  const blocked = !!active
  useLayoutEffect(() => {
    if (!blocked) return
    const viewport = root.current?.querySelector(':scope > .ramis-viewport')
    viewport?.setAttribute('inert', '')
    return () => viewport?.removeAttribute('inert')
  }, [blocked, root])

  useLayoutEffect(() => {
    const last = previous.current
    previous.current = active
    if (last && !isOverlayOpen(active, last.token)) {
      const { root, trigger } = last
      if (
        trigger.isConnected &&
        !trigger.closest('[inert],[hidden],[aria-hidden="true"]')
      )
        trigger.focus({ preventScroll: true })
      if (document.activeElement !== trigger && !active)
        root.focus({ preventScroll: true })
    }
  }, [active])

  return useMemo(
    () => ({
      ...actions,
      active,
      panelTool,
      setPanelTool,
      close() {
        setActive(active?.parent ?? null)
        if (active?.parentTool) setPanelTool(active.parentTool)
      },
      openCarousel(
        token: symbol,
        trigger: HTMLElement,
        surface: symbol | null,
      ) {
        if (!root.current || (active?.token ?? null) !== surface) return
        setActive({
          token,
          root: root.current,
          trigger,
          slide,
          parent: active ?? undefined,
          parentTool: active ? panelTool : undefined,
        })
        if (!active) setPanelTool(laserActive ? 'laser' : 'pointer')
      },
      open(id: string, trigger: HTMLElement) {
        const token = registry.current.get(id)?.values().next().value
        if (!token) {
          if (import.meta.env.DEV)
            console.warn(`Ramis.js: no DetailPanel registered for "${id}".`)
          return
        }
        if (root.current && !active) {
          setPanelTool(laserActive ? 'laser' : 'pointer')
          setActive({ token, root: root.current, trigger, slide })
        }
      },
    }),
    [actions, active, slide, root, laserActive, panelTool],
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
