import { Check, List } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { usePresentation } from './context'

export function SlideMenu({
  open,
  onOpen,
  onDismiss,
}: {
  open: boolean
  onOpen: () => void
  onDismiss: () => void
}) {
  const { isReady, slides, currentIndex, goTo } = usePresentation()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const id = useId()
  const expanded = open && isReady

  useEffect(() => {
    if (!expanded) return
    menu.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
    function outside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !trigger.current?.contains(event.target) &&
        !menu.current?.contains(event.target)
      )
        onDismiss()
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [expanded, onDismiss])

  function close() {
    onDismiss()
    trigger.current?.focus({ preventScroll: true })
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const items =
      event.currentTarget.querySelectorAll<HTMLButtonElement>('button')
    const index = Array.from(items).findIndex((item) => item === event.target)
    let next: number
    switch (event.key) {
      case 'Escape':
        close()
        return
      case 'Home':
      case 'PageUp':
        next = 0
        break
      case 'End':
      case 'PageDown':
        next = items.length - 1
        break
      case 'ArrowDown':
      case 'ArrowRight':
        next = (index + 1) % items.length
        break
      case 'ArrowUp':
      case 'ArrowLeft':
        next = (index + items.length - 1) % items.length
        break
      default:
        return
    }
    event.preventDefault()
    items[next]?.focus()
  }

  return (
    <div
      className="ramis:flex"
      onMouseDown={(event) => event.preventDefault()}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onDismiss()
      }}
    >
      <button
        type="button"
        ref={trigger}
        aria-label="Go to slide"
        data-ramis-tooltip="Go to slide"
        aria-haspopup="menu"
        aria-expanded={expanded}
        aria-controls={expanded ? id : undefined}
        disabled={!isReady || !slides.length}
        onClick={() => (expanded ? close() : onOpen())}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            onOpen()
          }
        }}
      >
        <List aria-hidden size={20} />
      </button>
      {expanded && (
        <div
          ref={menu}
          role="menu"
          aria-label="Slides"
          id={id}
          className="ramis-toolbar-menu ramis-slide-menu"
          onKeyDown={navigate}
        >
          {slides.map(({ title }, index) => (
            <button
              type="button"
              role="menuitemradio"
              aria-checked={index === currentIndex}
              key={index}
              tabIndex={-1}
              onClick={() => {
                goTo(index)
                close()
              }}
            >
              <span>{index + 1}</span>
              <span>{title?.trim() || 'Slide ' + (index + 1)}</span>
              {index === currentIndex && <Check size={16} aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
