import { Check, Monitor, Moon, Sun } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import type { ThemePreference } from './useTheme'

const options = {
  light: { label: 'Light', Icon: Sun },
  dark: { label: 'Dark', Icon: Moon },
  system: { label: 'System', Icon: Monitor },
} as const
const preferences = ['light', 'dark', 'system'] as const

export function ThemeMenu({
  open,
  onOpen,
  onDismiss,
  preference,
  select,
}: {
  open: boolean
  onOpen: () => void
  onDismiss: () => void
  preference: ThemePreference
  select: (preference: ThemePreference) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()
  const { label, Icon } = options[preference]

  useEffect(() => {
    if (!open) return
    container.current
      ?.querySelector<HTMLElement>('[aria-checked="true"]')
      ?.focus()
    function dismiss(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !container.current?.contains(event.target)
      )
        onDismiss()
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open, onDismiss])

  function close() {
    onDismiss()
    trigger.current?.focus({ preventScroll: true })
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const items = Array.from(event.currentTarget.querySelectorAll('button'))
    const index = items.findIndex((item) => item === event.target)
    let next: number
    switch (event.key) {
      case 'Escape':
        event.preventDefault()
        close()
        return
      case 'Home':
        next = 0
        break
      case 'End':
        next = items.length - 1
        break
      case 'ArrowDown':
        next = (index + 1) % items.length
        break
      case 'ArrowUp':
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
      ref={container}
      className="ramis:flex"
      onMouseDown={(event) => event.preventDefault()}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onDismiss()
      }}
    >
      <button
        type="button"
        ref={trigger}
        aria-label={`Theme: ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        data-ramis-tooltip={`Theme: ${label}`}
        onClick={() => (open ? close() : onOpen())}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            onOpen()
          }
        }}
      >
        <Icon size={18} aria-hidden />
      </button>
      {open && (
        <div
          id={id}
          role="menu"
          aria-label="Theme"
          className="ramis-toolbar-menu ramis-theme-menu"
          onKeyDown={navigate}
        >
          {preferences.map((value) => {
            const { label, Icon } = options[value]
            return (
              <button
                key={value}
                type="button"
                role="menuitemradio"
                aria-checked={value === preference}
                tabIndex={-1}
                onClick={() => {
                  select(value)
                  close()
                }}
              >
                <Icon size={16} aria-hidden />
                <span>{label}</span>
                {value === preference && <Check size={16} aria-hidden />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
