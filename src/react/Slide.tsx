import { useContext, useRef } from 'react'
import type { ReactNode } from 'react'
import type {
  SlideMetadata,
  Transition,
  TransitionSpeed,
} from '../core/presentation'
import { AppearanceContext, resolveAppearance } from './appearance'
import type { PresentationTheme } from './appearance'

export interface SlideProps extends SlideMetadata, PresentationTheme {
  children?: ReactNode
  className?: string
  autoAnimate?: boolean
  autoAnimateDuration?: number
  autoAnimateEasing?: string
  autoAnimateId?: string
  autoAnimateRestart?: boolean
  transition?: Transition
  transitionSpeed?: TransitionSpeed
}

export function Slide({
  children,
  title,
  id,
  className,
  autoAnimate,
  autoAnimateDuration,
  autoAnimateEasing,
  autoAnimateId,
  autoAnimateRestart,
  transition,
  transitionSpeed,
  ...theme
}: SlideProps) {
  const inherited = useContext(AppearanceContext)
  const source = useRef<HTMLDivElement>(null)
  const style = resolveAppearance(inherited.style, theme)
  return (
    <section
      aria-label={title}
      id={id}
      data-auto-animate={autoAnimate ? '' : undefined}
      data-auto-animate-duration={autoAnimateDuration}
      data-auto-animate-easing={autoAnimateEasing}
      data-auto-animate-id={autoAnimateId}
      data-auto-animate-restart={autoAnimateRestart ? '' : undefined}
      data-transition={transition}
      data-transition-speed={transitionSpeed}
    >
      <div ref={source} className={className} style={style}>
        <AppearanceContext.Provider value={{ style, source }}>
          {children}
        </AppearanceContext.Provider>
      </div>
    </section>
  )
}
