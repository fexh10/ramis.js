import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect.js'
import { useContext, useId, useRef } from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import type {
  SlideMetadata,
  Transition,
  TransitionSpeed,
} from '../core/presentation.js'
import { AppearanceContext, resolveAppearance } from './appearance.js'
import type { PresentationStyle, PresentationTheme } from './appearance.js'
import { SlideActivity } from './slideActivity.js'

export interface SlideProps extends SlideMetadata, PresentationTheme {
  children?: ReactNode
  className?: string
  align?: 'left' | 'center' | 'right' | 'stretch'
  valign?:
    | 'top'
    | 'center'
    | 'bottom'
    | 'space-between'
    | 'space-around'
    | 'space-evenly'
  padding?: number | string
  gap?: number | string
  textAlign?: CSSProperties['textAlign']
  autoAnimate?: boolean
  autoAnimateDuration?: number
  autoAnimateEasing?: string
  autoAnimateId?: string
  autoAnimateRestart?: boolean
  transition?: Transition
  transitionSpeed?: TransitionSpeed
  backgroundTransition?: Transition
}

const verticalAlignment = {
  top: 'flex-start',
  center: 'center',
  bottom: 'flex-end',
  'space-between': 'space-between',
  'space-around': 'space-around',
  'space-evenly': 'space-evenly',
}

export function Slide({
  children,
  title,
  id,
  className,
  align,
  valign,
  padding,
  gap,
  textAlign,
  autoAnimate,
  autoAnimateDuration,
  autoAnimateEasing,
  autoAnimateId,
  autoAnimateRestart,
  transition,
  transitionSpeed,
  backgroundTransition,
  ...theme
}: SlideProps): ReactElement {
  const inherited = useContext(AppearanceContext)
  const slideKey = useId()
  const source = useRef<HTMLDivElement>(null)
  const appearance = resolveAppearance(
    inherited,
    textAlign === undefined
      ? theme
      : { ...theme, style: { textAlign, ...theme.style } },
  )
  const hasLayout =
    align !== undefined ||
    valign !== undefined ||
    padding !== undefined ||
    gap !== undefined
  const style: PresentationStyle | undefined = hasLayout
    ? {
        '--ramis-slide-layout-justify': verticalAlignment[valign ?? 'top'],
        '--ramis-slide-layout-padding':
          typeof padding === 'number' ? `${padding}px` : (padding ?? '0px'),
        '--ramis-slide-layout-gap':
          typeof gap === 'number' ? `${gap}px` : (gap ?? '0px'),
        ...appearance.style,
      }
    : appearance.style
  const background = appearance.background ?? undefined
  const image = background?.image !== undefined ? background : undefined
  const video = background?.video !== undefined ? background : undefined
  const iframe = background?.iframe !== undefined ? background : undefined
  const interactive = !!(iframe?.iframe && iframe.interactive)
  useIsomorphicLayoutEffect(() => {
    source.current?.toggleAttribute('inert', interactive)
  }, [interactive])
  return (
    <section
      data-ramis-slide={slideKey}
      aria-label={title}
      id={id}
      data-auto-animate={autoAnimate ? '' : undefined}
      data-auto-animate-duration={autoAnimateDuration}
      data-auto-animate-easing={autoAnimateEasing}
      data-auto-animate-id={autoAnimateId}
      data-auto-animate-restart={autoAnimateRestart ? '' : undefined}
      data-transition={transition}
      data-transition-speed={transitionSpeed}
      data-background-color={background?.color}
      data-background-gradient={background?.gradient}
      data-background-image={image?.image}
      data-background-video={
        typeof video?.video === 'string' ? video.video : video?.video.join(',')
      }
      data-background-video-loop={video?.loop ? '' : undefined}
      data-background-video-muted={video?.muted ? '' : undefined}
      data-background-iframe={iframe?.iframe}
      data-background-interactive={interactive ? '' : undefined}
      data-background-size={image?.size ?? video?.size}
      data-background-position={image?.position}
      data-background-repeat={image?.repeat}
      data-background-opacity={
        image?.opacity ?? video?.opacity ?? iframe?.opacity
      }
      data-background-transition={backgroundTransition}
      data-preload={iframe?.preload ? '' : undefined}
    >
      <div
        ref={source}
        className={className}
        data-ramis-layout={hasLayout ? (align ?? 'stretch') : undefined}
        style={style}
      >
        <AppearanceContext.Provider value={{ ...appearance, source }}>
          <SlideActivity slideKey={slideKey}>{children}</SlideActivity>
        </AppearanceContext.Provider>
      </div>
    </section>
  )
}
