type BackgroundKind = 'color' | 'gradient' | 'image' | 'video' | 'iframe'

type BackgroundSource<Kind extends BackgroundKind, Source = string> = Record<
  Kind,
  Source
> & { [Other in Exclude<BackgroundKind, Kind>]?: never }

type BackgroundOpacity = { opacity?: number }

export type SlideBackground =
  | BackgroundSource<'color'>
  | BackgroundSource<'gradient'>
  | (BackgroundSource<'image'> &
      BackgroundOpacity & { size?: string; position?: string; repeat?: string })
  | (BackgroundSource<'video', string | readonly string[]> &
      BackgroundOpacity & {
        size?: 'cover' | 'contain'
        loop?: boolean
        muted?: boolean
      })
  | (BackgroundSource<'iframe'> &
      BackgroundOpacity & { interactive?: boolean; preload?: boolean })

export interface ParallaxBackground {
  image: string
  size: string
  horizontal?: number
  vertical?: number
}
