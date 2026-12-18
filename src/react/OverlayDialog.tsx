import { X } from 'lucide-react'
import { useCallback, useId, useLayoutEffect, useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { OverlaySurfaceContext } from './overlay'
import { PanelLaser } from './tools/PanelLaser'

export function OverlayDialog({
  root,
  token,
  title,
  label,
  closeLabel,
  className,
  style,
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
  current: boolean
  laser: boolean
  close(): void
  children: ReactNode
}) {
  const titleId = useId()
  const button = useRef<HTMLButtonElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (current) button.current?.focus({ preventScroll: true })
  }, [current])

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
        !(event.target instanceof Node) ||
        !element.contains(event.target)
      )
        return
      if (event.key === 'Escape') {
        event.stopPropagation()
        close()
      }
      if (event.key !== 'Tab') return
      const items = Array.from(
        element.querySelectorAll<HTMLElement>(
          'button,input,textarea,select,a[href],[tabindex],[contenteditable="true"],summary',
        ),
      ).filter(
        (el) =>
          el.tabIndex >= 0 &&
          !el.matches(':disabled,input[type=hidden]') &&
          !el.closest('[hidden],[inert]') &&
          el.checkVisibility?.() !== false,
      )
      const first = items[0]
      const last = items.at(-1)
      if (
        event.shiftKey
          ? document.activeElement === first
          : document.activeElement === last
      ) {
        event.preventDefault()
        const destination = event.shiftKey ? last : first
        destination?.focus()
      }
    },
    [close],
  )

  useLayoutEffect(() => {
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
      if (document.activeElement === document.body)
        button.current?.focus({ preventScroll: true })
    }
    // A carousel can move its existing portal into this dialog.
    element.addEventListener('keydown', handleMovedCarouselKey)
    element.addEventListener('click', restoreClickFocus, true)
    return () => {
      element.removeEventListener('keydown', handleMovedCarouselKey)
      element.removeEventListener('click', restoreClickFocus, true)
    }
  }, [handleKey])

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
          <button
            type="button"
            ref={button}
            aria-label={closeLabel}
            onClick={close}
          >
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
