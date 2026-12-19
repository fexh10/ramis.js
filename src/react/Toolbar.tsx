import {
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  PenTool,
} from 'lucide-react'
import { useCallback, useId, useRef, useState } from 'react'
import { usePresentation } from './context'
import { SlideMenu } from './SlideMenu'
import { ThemeMenu } from './ThemeMenu'
import type { ThemePreference } from './useTheme'
import { shortcutTooltip } from './keyboard'
import type { ShortcutHints } from './keyboard'

type ToolbarMenu = 'slides' | 'theme'

function SlideCounter({
  restoreFocusRef,
}: {
  restoreFocusRef: { current: boolean }
}) {
  const { currentIndex, totalSlides, isReady, goTo } = usePresentation()
  const [editing, setEditing] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const errorId = useId()
  const number = totalSlides ? currentIndex + 1 : 0

  return (
    <span className="ramis-counter" aria-live="polite" aria-atomic="true">
      {editing ? (
        <input
          autoFocus
          inputMode="numeric"
          aria-label="Slide number"
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          defaultValue={number}
          onFocus={(event) => event.currentTarget.select()}
          onChange={() => setInvalid(false)}
          onBlur={() => setEditing(false)}
          onKeyDown={(event) => {
            if (
              event.nativeEvent.isComposing ||
              !['Enter', 'Escape'].includes(event.key)
            )
              return
            event.preventDefault()
            if (event.key === 'Enter') {
              const value = event.currentTarget.value
              const slide = Number(value)
              if (!/^\d+$/.test(value) || slide < 1 || slide > totalSlides) {
                setInvalid(true)
                return
              }
              goTo(slide - 1)
            }
            restoreFocusRef.current = true
            setEditing(false)
          }}
        />
      ) : (
        <button
          type="button"
          disabled={!isReady || !totalSlides}
          aria-label={`Edit slide number, current slide ${number}`}
          data-ramis-tooltip="Edit slide number"
          ref={(button) => {
            if (button && restoreFocusRef.current) {
              restoreFocusRef.current = false
              button.focus({ preventScroll: true })
            }
          }}
          onClick={() => {
            setInvalid(false)
            setEditing(true)
          }}
        >
          {number}
        </button>
      )}
      <span>/</span>
      <span className="ramis-total">{totalSlides}</span>
      <span hidden id={errorId}>
        Enter a whole number from 1 to {totalSlides}.
      </span>
    </span>
  )
}

export function Toolbar({
  visible,
  blocked,
  theme,
  shortcutHints,
  tools,
}: {
  visible: boolean
  blocked: boolean
  theme: {
    preference: ThemePreference
    select: (preference: ThemePreference) => void
  }
  shortcutHints: ShortcutHints
  tools?: {
    id: string
    expanded: boolean
    toggle: () => void
    close: () => void
  }
}) {
  const restoreFocusRef = useRef(false)
  const [menu, setMenu] = useState<ToolbarMenu | null>(null)
  if (menu && (!visible || blocked || tools?.expanded)) setMenu(null)

  const dismissSlides = useCallback(() => {
    setMenu((current) => (current === 'slides' ? null : current))
  }, [])
  const dismissTheme = useCallback(() => {
    setMenu((current) => (current === 'theme' ? null : current))
  }, [])

  function openMenu(next: ToolbarMenu) {
    if (tools?.expanded) tools.close()
    setMenu(next)
  }

  const {
    canPrevious,
    canNext,
    previous,
    next,
    currentIndex,
    isFullscreen,
    toggleFullscreen,
  } = usePresentation()
  const fullscreenLabel = isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'
  const FullscreenIcon = isFullscreen ? Minimize : Maximize

  return (
    <div
      role="group"
      aria-label="Presentation controls"
      aria-hidden={!visible || blocked || undefined}
      data-ramis-controls=""
      data-fullscreen-controls={isFullscreen || undefined}
      ref={(element) => {
        element?.toggleAttribute('inert', !visible || blocked)
      }}
      className="ramis-toolbar ramis:flex ramis:items-center ramis:justify-self-center"
    >
      <button
        type="button"
        aria-label="Previous slide"
        data-ramis-tooltip={shortcutTooltip(
          'Previous slide',
          shortcutHints,
          'previous',
        )}
        disabled={!canPrevious}
        onClick={previous}
      >
        <ChevronLeft aria-hidden size={20} />
      </button>
      <SlideCounter
        key={visible ? currentIndex : 'counter-hidden'}
        restoreFocusRef={restoreFocusRef}
      />
      <button
        type="button"
        aria-label="Next slide"
        data-ramis-tooltip={shortcutTooltip(
          'Next slide',
          shortcutHints,
          'next',
        )}
        disabled={!canNext}
        onClick={next}
      >
        <ChevronRight aria-hidden size={20} />
      </button>
      <span className="ramis-divider" />
      <SlideMenu
        open={menu === 'slides'}
        onOpen={() => openMenu('slides')}
        onDismiss={dismissSlides}
      />
      {tools && (
        <button
          type="button"
          aria-label="Toggle presentation tools"
          data-ramis-tooltip={shortcutTooltip(
            'Presentation tools',
            shortcutHints,
            'toggleTools',
          )}
          aria-expanded={tools.expanded}
          aria-controls={tools.expanded ? tools.id : undefined}
          onClick={(event) => {
            if (menu) event.currentTarget.focus({ preventScroll: true })
            tools.toggle()
          }}
        >
          <PenTool aria-hidden size={18} />
        </button>
      )}
      <ThemeMenu
        open={menu === 'theme'}
        onOpen={() => openMenu('theme')}
        onDismiss={dismissTheme}
        preference={theme.preference}
        select={theme.select}
      />
      <span className="ramis-divider" />
      <button
        type="button"
        aria-label={fullscreenLabel}
        data-ramis-tooltip={shortcutTooltip(
          fullscreenLabel,
          shortcutHints,
          'toggleFullscreen',
        )}
        onClick={toggleFullscreen}
        disabled={
          typeof document !== 'undefined' &&
          document.fullscreenEnabled === false
        }
      >
        <FullscreenIcon aria-hidden size={18} />
      </button>
    </div>
  )
}
