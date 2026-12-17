import { X } from 'lucide-react'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode, KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { useOverlay } from './overlay'
import { PanelLaser } from './tools/PanelLaser'
import { useTools } from './tools/context'

export interface DetailPanelProps {
  id: string
  title?: string
  children?: ReactNode
  className?: string
}

export function DetailPanel({
  id,
  title,
  children,
  className,
}: DetailPanelProps) {
  const { active, register, close, panelTool } = useOverlay()
  const { enabled } = useTools()
  const [token] = useState(() => Symbol())
  const titleId = useId()
  const button = useRef<HTMLButtonElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const laser = enabled && panelTool === 'laser'
  const visible = active?.token === token
  useLayoutEffect(() => register(id, token), [register, id, token])
  useLayoutEffect(() => {
    if (visible) button.current?.focus({ preventScroll: true })
  }, [visible])
  if (!visible) return null

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      event.stopPropagation()
      close()
    }
    if (event.key !== 'Tab') return
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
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
  }

  return createPortal(
    <div
      className="ramis-overlay"
      onClick={(event) => {
        event.stopPropagation()
        if (event.target === event.currentTarget) close()
        // Safari may leave focus on the document after a pointer click.
        else if (document.activeElement === document.body)
          button.current?.focus({ preventScroll: true })
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : 'Details'}
        className={`ramis-panel ${className ?? ''}`.trim()}
        onKeyDown={handleKey}
      >
        <div className="ramis-panel-header">
          {title && <h2 id={titleId}>{title}</h2>}
          <button
            type="button"
            ref={button}
            aria-label="Close details"
            onClick={close}
          >
            <X size={20} aria-hidden />
          </button>
        </div>
        <div className="ramis-panel-body">
          <div
            ref={content}
            className="ramis-panel-content"
            data-laser={laser || undefined}
            tabIndex={0}
          >
            {children}
          </div>
          {laser && <PanelLaser contentRef={content} />}
        </div>
      </div>
    </div>,
    active.root,
  )
}
