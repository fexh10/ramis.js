import type { RevealConfig } from 'reveal.js'
import type { EngineSettings } from '../../core/presentation'

export function revealSettings({
  slideNumber,
  progress,
  transition,
  transitionSpeed,
  backgroundTransition = 'fade',
  parallaxBackground,
  preloadIframes,
}: EngineSettings): RevealConfig {
  return {
    slideNumber: slideNumber === true ? 'c' : slideNumber,
    progress,
    transition,
    transitionSpeed,
    backgroundTransition,
    parallaxBackgroundImage: parallaxBackground?.image ?? '',
    parallaxBackgroundSize: parallaxBackground?.size ?? '',
    parallaxBackgroundHorizontal: parallaxBackground?.horizontal ?? null,
    parallaxBackgroundVertical: parallaxBackground?.vertical ?? null,
    preloadIframes: preloadIframes ?? null,
  }
}

export function sameRevealSettings(
  previous: EngineSettings | undefined,
  settings: EngineSettings,
) {
  const parallax = settings.parallaxBackground
  const previousParallax = previous?.parallaxBackground
  return (
    previous?.slideNumber === settings.slideNumber &&
    previous.progress === settings.progress &&
    previous.transition === settings.transition &&
    previous.transitionSpeed === settings.transitionSpeed &&
    previous.backgroundTransition === settings.backgroundTransition &&
    previous.preloadIframes === settings.preloadIframes &&
    previousParallax?.image === parallax?.image &&
    previousParallax?.size === parallax?.size &&
    previousParallax?.horizontal === parallax?.horizontal &&
    previousParallax?.vertical === parallax?.vertical
  )
}
