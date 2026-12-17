import { ChevronLeft, ChevronRight, Maximize } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { usePresentation } from './context'
import { SlideMenu } from './SlideMenu'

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
          title="Edit slide number"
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

export function Toolbar() {
  const restoreFocusRef = useRef(false)
  const {
    canPrevious,
    canNext,
    previous,
    next,
    currentIndex,
    toggleFullscreen,
  } = usePresentation()

  return (
    <div
      role="group"
      aria-label="Presentation controls"
      className="ramis-toolbar ramis:flex ramis:items-center ramis:justify-self-center"
    >
      <button
        type="button"
        aria-label="Previous slide"
        title="Previous slide (←)"
        disabled={!canPrevious}
        onClick={previous}
      >
        <ChevronLeft aria-hidden size={20} />
      </button>
      <SlideCounter key={currentIndex} restoreFocusRef={restoreFocusRef} />
      <button
        type="button"
        aria-label="Next slide"
        title="Next slide (→)"
        disabled={!canNext}
        onClick={next}
      >
        <ChevronRight aria-hidden size={20} />
      </button>
      <span className="ramis-divider" />
      <SlideMenu />
      <span className="ramis-divider" />
      <button
        type="button"
        aria-label="Enter fullscreen"
        title="Enter fullscreen (F)"
        onClick={toggleFullscreen}
        disabled={
          typeof document !== 'undefined' &&
          document.fullscreenEnabled === false
        }
      >
        <Maximize aria-hidden size={18} />
      </button>
    </div>
  )
}
