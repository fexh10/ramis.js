import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect.js'
import { createContext, useContext, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { keepModalFocus, scheduleModalFocus } from './modalFocus'
import { isAvailable } from './visibility'

interface ActivePanel {
  token: symbol
  root: HTMLElement
  trigger: HTMLElement
  slide: HTMLElement | undefined
  origin?: HTMLElement
  parentSurface?: HTMLElement
  parent?: ActivePanel
  parentTool?: 'pointer' | 'laser'
}

export function isOverlayOpen(active: ActivePanel | null, token: symbol) {
  for (let panel = active; panel; panel = panel.parent ?? null)
    if (panel.token === token) return true
  return false
}

export const OverlaySurfaceContext = createContext<symbol | null>(null)

function canUseTrigger({ root, trigger }: ActivePanel) {
  return (
    root.contains(trigger) &&
    !trigger.matches(':disabled,[aria-disabled="true"],input[type="hidden"]')
  )
}

export function useOverlayState(
  root: RefObject<HTMLElement | null>,
  slide: HTMLElement | undefined,
  laserActive: boolean,
  fragmentRevision = 0,
  hasCustomControls = false,
) {
  const registry = useRef(new Map<string, Set<symbol>>())
  const [active, setActive] = useState<ActivePanel | null>(null)
  const [panelTool, setPanelTool] = useState<'pointer' | 'laser'>('pointer')
  const previous = useRef<ActivePanel | null>(null)
  const inertBackground = useRef<ReadonlySet<Element> | null>(null)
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

  const blocked = !!active
  useIsomorphicLayoutEffect(() => {
    if (!blocked) return
    const background = root.current?.querySelectorAll(
      ':scope > .ramis-viewport, :scope > [data-ramis-custom-controls]',
    )
    const isolated = new Set<Element>()
    for (const element of background ?? []) {
      if (element.hasAttribute('inert')) continue
      isolated.add(element)
      element.setAttribute('inert', '')
    }
    inertBackground.current = isolated
    return () => {
      inertBackground.current = null
      for (const element of isolated) element.removeAttribute('inert')
    }
  }, [blocked, hasCustomControls, root])

  useIsomorphicLayoutEffect(() => {
    if (!active) return
    const { root } = active
    function validate() {
      let remaining = active
      for (let panel = active; panel; panel = panel.parent ?? null) {
        // Expanded controls move into the dialog. Check their original slot,
        // allowing only the background and parent surface blocked by this stack.
        const origin = panel.origin ?? panel.trigger
        if (
          panel.slide !== slide ||
          !canUseTrigger(panel) ||
          !root.contains(origin) ||
          (panel.parentSurface && !panel.parentSurface.contains(origin)) ||
          !isAvailable(origin, panel.parentSurface, inertBackground.current)
        )
          remaining = panel.parent ?? null
      }
      if (remaining !== active)
        setActive((current) => (current === active ? remaining : current))
      else scheduleModalFocus(root.ownerDocument)
    }
    validate()
    const observer = new MutationObserver(validate)
    const attributeFilter = [
      'aria-disabled',
      'aria-hidden',
      'class',
      'contenteditable',
      'disabled',
      'hidden',
      'inert',
      'open',
      'style',
      'tabindex',
      'type',
    ]
    observer.observe(root, { subtree: true, childList: true, attributeFilter })
    for (
      let ancestor = root.parentElement;
      ancestor;
      ancestor = ancestor.parentElement
    )
      observer.observe(ancestor, { childList: true, attributeFilter })
    return () => observer.disconnect()
  }, [active, slide, fragmentRevision])

  useIsomorphicLayoutEffect(() => {
    const last = previous.current
    previous.current = active
    if (!last || isOverlayOpen(active, last.token)) return
    let closed = last
    while (closed.parent && !isOverlayOpen(active, closed.parent.token))
      closed = closed.parent
    const { root, trigger, parentTool } = closed
    if (active && parentTool) setPanelTool(parentTool)
    if (canUseTrigger(closed) && isAvailable(trigger))
      trigger.focus({ preventScroll: true })
    if (root.ownerDocument.activeElement !== trigger) {
      if (active) keepModalFocus(root.ownerDocument)
      else if (isAvailable(root)) root.focus({ preventScroll: true })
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
      },
      openCarousel(
        token: symbol,
        trigger: HTMLElement,
        surface: symbol | null,
        origin: HTMLElement,
      ) {
        if (!root.current || (active?.token ?? null) !== surface) return
        setActive({
          token,
          root: root.current,
          trigger,
          slide,
          origin,
          parentSurface: active
            ? (origin.closest<HTMLElement>('.ramis-overlay') ?? undefined)
            : undefined,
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
