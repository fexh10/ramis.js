import type { ReactNode } from 'react'
import type {
  SlideMetadata,
  Transition,
  TransitionSpeed,
} from '../core/presentation'

export interface SlideProps extends SlideMetadata {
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
}: SlideProps) {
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
      <div className={className}>{children}</div>
    </section>
  )
}
