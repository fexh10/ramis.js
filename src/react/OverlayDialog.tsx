import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect.js'
import { X } from 'lucide-react'
import { useCallback, useContext, useId, useRef } from 'react'
import type { CSSProperties, ReactNode, RefObject } from 'react'
import { createPortal } from 'react-dom'
import { AppearanceContext } from './appearance'
import {
  isTopModal,
  keepModalFocus,
  moveModalFocus,
  registerModal,
} from './modalFocus'
import { OverlaySurfaceContext } from './overlay'
import { PanelLaser } from './tools/PanelLaser'

function copyCustomProperties(
  values: Map<string, string>,
  source: CSSStyleDeclaration,
  inherited: CSSStyleDeclaration,
) {
  for (const property of new Set([
    ...Array.from(source),
    ...Array.from(inherited),
  ])) {
    // Reveal's dimensions and scale apply only inside the canvas.
    if (!property.startsWith('--') || property.startsWith('--slide-')) continue
    const value = source.getPropertyValue(property)
    if (value !== inherited.getPropertyValue(property))
      values.set(property, value || 'initial')
  }
}

export function OverlayDialog({
  root,
  token,
  title,
  label,
  closeLabel,
  className,
  style,
  appearanceSource,
  current,
  laser,
  close,
  children,
}: {
  root: HTMLElement
  token: symbol
  title?: string
  label: string
  closeLabel: string
  className?: string
  style?: CSSProperties
  appearanceSource?: RefObject<HTMLElement | null>
  current: boolean
  laser: boolean
  close(): void
  children: ReactNode
}) {
  const titleId = useId()
  const content = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDivElement>(null)
  const appearance = useContext(AppearanceContext)

  useIsomorphicLayoutEffect(() => {
    const destination = content.current!
    const slide = appearance.source?.current
    const inline = appearanceSource?.current
    const rootStyle = getComputedStyle(root)
    const slideStyle = slide && getComputedStyle(slide)
    const values = new Map<string, string>()

    // Keep themed text on a matching surface, even over slide media.
    if (appearance.style?.color && appearance.solidBackground)
      values.set('background-color', appearance.solidBackground)

    for (const [property, value] of Object.entries(appearance.style ?? {})) {
      const cssProperty = property === 'fontFamily' ? 'font-family' : property
      if (
        cssProperty.startsWith('--') ||
        cssProperty === 'color' ||
        cssProperty === 'font-family'
      ) {
        values.set(
          cssProperty,
          slideStyle?.getPropertyValue(cssProperty) || String(value),
        )
      }
    }
    if (slideStyle) copyCustomProperties(values, slideStyle, rootStyle)
    if (inline) {
      // When expanding inside a panel, the slide supplies current appearance.
      // The inline slot supplies overrides from within that panel.
      const panel = inline.closest('.ramis-panel-content')
      const inherited = panel
        ? getComputedStyle(panel)
        : (slideStyle ?? rootStyle)
      const inlineStyle = getComputedStyle(inline)
      copyCustomProperties(values, inlineStyle, inherited)
      for (const property of ['color', 'font-family']) {
        const value = inlineStyle.getPropertyValue(property)
        if (
          values.has(property) &&
          value !== inherited.getPropertyValue(property)
        )
          values.set(property, value)
      }
    }

    destination.removeAttribute('style')
    for (const [property, value] of values)
      destination.style.setProperty(property, value)
  })

  useIsomorphicLayoutEffect(() => {
    return registerModal(dialog.current!)
  }, [])

  const handleKey = useCallback(
    (
      event: Pick<
        KeyboardEvent,
        | 'key'
        | 'defaultPrevented'
        | 'shiftKey'
        | 'target'
        | 'stopPropagation'
        | 'preventDefault'
      >,
    ) => {
      const element = dialog.current!
      if (
        event.defaultPrevented ||
        !isTopModal(element) ||
        !(event.target instanceof Node) ||
        !element.contains(event.target)
      )
        return
      if (event.key === 'Escape') {
        event.stopPropagation()
        close()
      }
      if (event.key !== 'Tab') return
      event.preventDefault()
      moveModalFocus(element, event.shiftKey)
    },
    [close],
  )

  useIsomorphicLayoutEffect(() => {
    const element = dialog.current!
    function handleMovedCarouselKey(event: KeyboardEvent) {
      if (
        event.isComposing ||
        !(event.target instanceof Element) ||
        !event.target.closest('[data-ramis-carousel-expanded]') ||
        event.target.closest('.ramis-panel') !== element
      )
        return
      handleKey(event)
    }
    function restoreClickFocus() {
      // Safari may leave focus on the document after a pointer click.
      if (root.ownerDocument.activeElement === root.ownerDocument.body)
        keepModalFocus(root.ownerDocument)
    }
    // A carousel can move its inline DOM into this dialog.
    element.addEventListener('keydown', handleMovedCarouselKey)
    element.addEventListener('click', restoreClickFocus, true)
    return () => {
      element.removeEventListener('keydown', handleMovedCarouselKey)
      element.removeEventListener('click', restoreClickFocus, true)
    }
  }, [handleKey, root])

  return createPortal(
    <div
      className="ramis-overlay"
      hidden={!current}
      onClick={(event) => {
        event.stopPropagation()
        if (event.target === event.currentTarget) close()
      }}
    >
      <div
        ref={dialog}
        role="dialog"
        tabIndex={-1}
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : label}
        className={`ramis-panel ${className ?? ''}`.trim()}
        style={style}
        onKeyDown={(event) => {
          if (!event.nativeEvent.isComposing) handleKey(event)
        }}
      >
        <div className="ramis-panel-header">
          {title && <h2 id={titleId}>{title}</h2>}
          <button type="button" aria-label={closeLabel} onClick={close}>
            <X size={20} aria-hidden />
          </button>
        </div>
        <div className="ramis-panel-body">
          <div
            ref={content}
            className="ramis-panel-content"
            data-laser={(current && laser) || undefined}
            tabIndex={0}
          >
            <OverlaySurfaceContext.Provider value={token}>
              {children}
            </OverlaySurfaceContext.Provider>
          </div>
          {current && laser && <PanelLaser contentRef={content} />}
        </div>
      </div>
    </div>,
    root,
  )
}
