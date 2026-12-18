import type { PresentationStyle, PresentationTheme } from './appearance.js'

type PresentationThemePreset = Readonly<
  Required<
    Pick<
      PresentationTheme,
      'accentColor' | 'highlightColor' | 'color' | 'fontFamily'
    >
  > & {
    background: Readonly<{ color: string }>
    style: Readonly<PresentationStyle>
  }
>

interface Palette {
  background: string
  color: string
  accentColor: string
  highlightColor: string
  highlightBackground?: string
  fontFamily: string
  muted: string
  surface: string
  control: string
  border: string
  dot: string
  track: string
  numberFont?: string
  numberSize: string
  numberWeight: number
  numberOffset: string
  progressHeight: string
}

function preset({
  background,
  color,
  accentColor,
  highlightColor,
  highlightBackground,
  fontFamily,
  muted,
  surface,
  control,
  border,
  dot,
  track,
  numberFont = fontFamily,
  numberSize,
  numberWeight,
  numberOffset,
  progressHeight,
}: Palette): PresentationThemePreset {
  return Object.freeze({
    background: Object.freeze({ color: background }),
    color,
    accentColor,
    highlightColor,
    fontFamily,
    style: Object.freeze({
      ...(highlightBackground && {
        '--ramis-highlight-background': highlightBackground,
      }),
      '--ramis-slide-number-color': muted,
      '--ramis-slide-number-font-family': numberFont,
      '--ramis-slide-number-font-size': numberSize,
      '--ramis-slide-number-font-weight': numberWeight,
      '--ramis-slide-number-offset': numberOffset,
      // The progress fill follows the active slide's accent.
      '--ramis-progress-track-color': track,
      '--ramis-progress-height': progressHeight,
      '--ramis-tabs-active-color': control,
      '--ramis-tabs-inactive-color': muted,
      '--ramis-tabs-hover-color': control,
      '--ramis-tabs-border-color': border,
      '--ramis-tabs-background': background,
      '--ramis-tabs-active-background': surface,
      '--ramis-carousel-control-foreground': control,
      '--ramis-carousel-control-background': surface,
      '--ramis-carousel-dot-inactive': dot,
      '--ramis-carousel-caption-color': muted,
      '--ramis-carousel-counter-color': muted,
      '--ramis-info-trigger-background': surface,
      '--ramis-info-trigger-border-color': border,
    } satisfies PresentationStyle),
  })
}

const system =
  'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
const mono = 'ui-monospace, "SFMono-Regular", Consolas, monospace'

export const presentationThemes = Object.freeze({
  default: preset({
    background: '#ffffff',
    color: '#182336',
    accentColor: '#477fce',
    highlightColor: '#dc2626',
    fontFamily: system,
    muted: '#4b5c73',
    surface: '#e8effb',
    control: '#233e66',
    border: '#889cba',
    dot: '#8995a8',
    track: '#e8effb',
    numberSize: '18px',
    numberWeight: 600,
    numberOffset: '16px',
    progressHeight: '5px',
  }),
  academic: preset({
    background: '#f8fafc',
    color: '#1e293b',
    accentColor: '#315e9d',
    highlightColor: '#2563eb',
    fontFamily: 'Cambria, "Times New Roman", serif',
    muted: '#475569',
    surface: '#dde8f4',
    control: '#254770',
    border: '#7f95b2',
    dot: '#828fa0',
    track: '#dce7f3',
    numberFont: system,
    numberSize: '17px',
    numberWeight: 600,
    numberOffset: '20px',
    progressHeight: '4px',
  }),
  midnight: preset({
    background: '#0f172a',
    color: '#f1f5f9',
    accentColor: '#38bdf8',
    highlightColor: '#fbbf24',
    fontFamily: system,
    muted: '#b3c4da',
    surface: '#24344b',
    control: '#c4eaff',
    border: '#617b9d',
    dot: '#697f9a',
    track: '#263852',
    numberFont: mono,
    numberSize: '16px',
    numberWeight: 500,
    numberOffset: '18px',
    progressHeight: '6px',
  }),
  editorial: preset({
    background: '#f5f0e7',
    color: '#292524',
    accentColor: '#78716c',
    highlightColor: '#b45309',
    highlightBackground: '#faf6ef',
    fontFamily: 'Georgia, "Palatino Linotype", Palatino, serif',
    muted: '#62564e',
    surface: '#e7dfd4',
    control: '#493b34',
    border: '#a18e80',
    dot: '#93887f',
    track: '#e7dfd4',
    numberSize: '19px',
    numberWeight: 700,
    numberOffset: '22px',
    progressHeight: '4px',
  }),
  minimal: preset({
    background: '#ffffff',
    color: '#171717',
    accentColor: '#737373',
    highlightColor: '#525252',
    fontFamily: 'Arial, Helvetica, sans-serif',
    muted: '#525252',
    surface: '#f2f2f2',
    control: '#262626',
    border: '#949494',
    dot: '#949494',
    track: '#ededed',
    numberSize: '16px',
    numberWeight: 500,
    numberOffset: '14px',
    progressHeight: '3px',
  }),
})
