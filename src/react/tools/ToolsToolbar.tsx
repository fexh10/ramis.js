import {
  Crosshair,
  Eraser,
  Highlighter,
  MousePointer2,
  Pen,
  Redo2,
  Trash2,
  Undo2,
  X,
} from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import { toolRanges } from '../../tools/config'
import type { StrokeStyle } from '../../tools/geometry'
import type { AnnotationSlide } from '../../tools/history'
import { useTools } from './context'
import { shortcutTooltip } from '../keyboard'
import type { ShortcutHints } from '../keyboard'

const choices = [
  { tool: 'pointer', name: 'Pointer', Icon: MousePointer2 },
  { tool: 'laser', name: 'Laser pointer', Icon: Crosshair },
  { tool: 'pen', name: 'Pen', Icon: Pen },
  { tool: 'highlighter', name: 'Highlighter', Icon: Highlighter },
  { tool: 'eraser', name: 'Eraser', Icon: Eraser },
] as const

const palette = [
  { label: 'Red', color: '#ef4444' },
  { label: 'Blue', color: '#183d9b' },
  { label: 'Yellow', color: '#ffe14d' },
  { label: 'White', color: '#ffffff' },
  { label: 'Black', color: '#182336' },
] as const

function ColorSettings({
  tool,
  value,
  change,
}: {
  tool: string
  value: string
  change: (color: string) => void
}) {
  const customSelected = !palette.some(({ color }) => color === value)
  return (
    <div
      className="ramis-color-settings"
      role="group"
      aria-label={tool + ' colors'}
    >
      {palette.map(({ label, color }) => (
        <button
          key={color}
          type="button"
          className="ramis-color-swatch"
          aria-label={tool + ' color preset: ' + label}
          data-ramis-tooltip={label}
          aria-pressed={value === color}
          style={{ backgroundColor: color }}
          onClick={() => change(color)}
        />
      ))}
      <label
        className="ramis-color-swatch ramis-custom-color"
        data-selected={customSelected || undefined}
        data-ramis-tooltip="Custom color"
      >
        <input
          type="color"
          aria-label={tool + ' custom color'}
          value={value}
          onChange={(event) => change(event.currentTarget.value)}
        />
        {customSelected && (
          <span
            className="ramis-custom-color-indicator"
            style={{ backgroundColor: value }}
            aria-hidden="true"
          />
        )}
      </label>
    </div>
  )
}

export function ToolsToolbar({
  id,
  slide,
  fullscreen,
  visible,
  blocked,
  close,
  shortcutHints,
}: {
  id: string
  slide: AnnotationSlide
  fullscreen: boolean
  visible: boolean
  blocked: boolean
  close: () => void
  shortcutHints: ShortcutHints
}) {
  const {
    activeTool,
    setActiveTool,
    pen,
    setPen,
    highlighter,
    setHighlighter,
    laser,
    setLaser,
    eraserSize,
    setEraserSize,
    history,
  } = useTools()
  const getCurrent = () => history.get(slide)
  const [visibility, setVisibility] = useState({
    fullscreen,
    visible,
    exiting: false,
  })
  if (visibility.fullscreen !== fullscreen || visibility.visible !== visible)
    setVisibility({
      fullscreen,
      visible,
      exiting:
        !visible && visibility.visible && visibility.fullscreen === fullscreen,
    })
  const { strokes, canUndo, canRedo } = useSyncExternalStore(
    history.subscribe,
    getCurrent,
    getCurrent,
  )
  const drawing =
    activeTool === 'pen' ||
    activeTool === 'highlighter' ||
    activeTool === 'laser'
  const style =
    activeTool === 'pen' ? pen : activeTool === 'laser' ? laser : highlighter
  const name =
    activeTool === 'pen'
      ? 'Pen'
      : activeTool === 'laser'
        ? 'Laser'
        : 'Highlighter'

  function changeStyle(patch: Partial<StrokeStyle>) {
    if (activeTool === 'pen') setPen((current) => ({ ...current, ...patch }))
    else if (activeTool === 'laser')
      setLaser((current) => ({ ...current, ...patch }))
    else setHighlighter((current) => ({ ...current, ...patch }))
  }

  function changeHistory(
    button: HTMLButtonElement,
    execute: () => boolean,
    available: () => boolean,
  ) {
    const focused = document.activeElement === button
    if (execute() && focused && !available())
      button.closest<HTMLElement>('.ramis-root')?.focus({ preventScroll: true })
  }

  return (
    <div
      id={id}
      role="group"
      aria-label="Presentation tools"
      className="ramis-tools-panel"
      data-ramis-controls=""
      data-open={visible || undefined}
      data-exiting={visibility.exiting || undefined}
      data-fullscreen-controls={fullscreen || undefined}
      aria-hidden={!visible || blocked || undefined}
      ref={(element) => {
        element?.toggleAttribute('inert', !visible || blocked)
      }}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget && visibility.exiting)
          setVisibility({ fullscreen, visible, exiting: false })
      }}
    >
      <div className="ramis-toolbar ramis-tool-buttons ramis:flex ramis:items-center">
        {choices.map(({ tool, name, Icon }) => (
          <button
            key={tool}
            type="button"
            aria-label={name}
            aria-pressed={activeTool === tool}
            data-ramis-tooltip={shortcutTooltip(name, shortcutHints, tool)}
            onClick={() => setActiveTool(tool)}
          >
            <Icon aria-hidden size={18} />
          </button>
        ))}
        <span className="ramis-divider" />
        <button
          type="button"
          aria-label="Undo annotation"
          data-ramis-tooltip="Undo annotation"
          disabled={!canUndo}
          onClick={(event) =>
            changeHistory(
              event.currentTarget,
              () => history.undo(slide),
              () => getCurrent().canUndo,
            )
          }
        >
          <Undo2 aria-hidden size={18} />
        </button>
        <button
          type="button"
          aria-label="Redo annotation"
          data-ramis-tooltip="Redo annotation"
          disabled={!canRedo}
          onClick={(event) =>
            changeHistory(
              event.currentTarget,
              () => history.redo(slide),
              () => getCurrent().canRedo,
            )
          }
        >
          <Redo2 aria-hidden size={18} />
        </button>
        <button
          type="button"
          aria-label="Clear slide annotations"
          data-ramis-tooltip="Clear slide annotations"
          disabled={!strokes.length}
          onClick={(event) =>
            changeHistory(
              event.currentTarget,
              () => history.clear(slide),
              () => getCurrent().strokes.length > 0,
            )
          }
        >
          <Trash2 aria-hidden size={18} />
        </button>
        <button
          type="button"
          aria-label="Close presentation tools"
          data-ramis-tooltip={shortcutTooltip(
            'Close presentation tools',
            shortcutHints,
            'toggleTools',
          )}
          onClick={close}
        >
          <X aria-hidden size={18} />
        </button>
      </div>
      {(drawing || activeTool === 'eraser') && (
        <div className="ramis-tool-settings ramis:flex ramis:items-center">
          {drawing && (
            <>
              <ColorSettings
                tool={name}
                value={style.color}
                change={(color) => changeStyle({ color })}
              />
              <label>
                Thickness
                <input
                  type="range"
                  aria-label={name + ' thickness'}
                  {...toolRanges[activeTool]}
                  step="any"
                  value={style.thickness}
                  onChange={(event) =>
                    changeStyle({
                      thickness: event.currentTarget.valueAsNumber,
                    })
                  }
                />
              </label>
            </>
          )}
          {activeTool === 'eraser' && (
            <label>
              Size
              <input
                type="range"
                {...toolRanges.eraser}
                step="any"
                value={eraserSize}
                aria-label="Eraser size"
                onChange={(event) =>
                  setEraserSize(event.currentTarget.valueAsNumber)
                }
              />
            </label>
          )}
        </div>
      )}
    </div>
  )
}
