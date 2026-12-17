export interface PenOptions {
  /** A three- or six-digit hexadecimal color. */
  color?: string
  /** Width in logical units relative to a 1000-unit slide height. */
  thickness?: number
}

export interface HighlighterOptions extends PenOptions {
  /** Opacity from 0 to 1. */
  opacity?: number
}

export interface EraserOptions {
  /** Diameter in logical units relative to a 1000-unit slide height. */
  size?: number
}

export interface LaserPointerOptions extends PenOptions {
  /** Time in milliseconds that a released stroke remains fully visible. */
  lingerDuration?: number
  /** Time in milliseconds over which the released stroke fades. */
  fadeDuration?: number
}

export interface PresentationToolsOptions {
  enabled?: boolean
  laser?: LaserPointerOptions
  pen?: PenOptions
  highlighter?: HighlighterOptions
  eraser?: EraserOptions
}

/** @internal */
export type PresentationTool =
  'pointer' | 'laser' | 'pen' | 'highlighter' | 'eraser'

/** @internal */
export const toolRanges = {
  pen: { min: 1, max: 20 },
  laser: { min: 1, max: 20 },
  highlighter: { min: 8, max: 60 },
  eraser: { min: 10, max: 100 },
} as const

function bounded(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : fallback
}

function color(value: string | undefined, fallback: string) {
  if (typeof value !== 'string' || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value))
    return fallback
  const hex = value.toLowerCase()
  return hex.length === 4
    ? '#' + [...hex.slice(1)].map((digit) => digit + digit).join('')
    : hex
}

/** @internal */
export function resolveToolOptions(options?: PresentationToolsOptions) {
  return {
    laser: {
      color: color(options?.laser?.color, '#ef4444'),
      thickness: bounded(
        options?.laser?.thickness,
        10,
        toolRanges.laser.min,
        toolRanges.laser.max,
      ),
      lingerDuration: bounded(
        options?.laser?.lingerDuration,
        1000,
        0,
        Infinity,
      ),
      fadeDuration: bounded(options?.laser?.fadeDuration, 350, 0, Infinity),
    },
    pen: {
      color: color(options?.pen?.color, '#183d9b'),
      thickness: bounded(
        options?.pen?.thickness,
        5,
        toolRanges.pen.min,
        toolRanges.pen.max,
      ),
    },
    highlighter: {
      color: color(options?.highlighter?.color, '#ffe14d'),
      thickness: bounded(
        options?.highlighter?.thickness,
        28,
        toolRanges.highlighter.min,
        toolRanges.highlighter.max,
      ),
      opacity: bounded(options?.highlighter?.opacity, 0.36, 0, 1),
    },
    eraserSize: bounded(
      options?.eraser?.size,
      38,
      toolRanges.eraser.min,
      toolRanges.eraser.max,
    ),
  }
}
