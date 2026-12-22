import { useIsomorphicLayoutEffect } from '../useIsomorphicLayoutEffect.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Dispatch, RefObject, SetStateAction } from 'react'
import { RevealAdapter } from '../../adapters/RevealAdapter'
import type {
  AspectRatio,
  EngineSettings,
  EngineSnapshot,
  PresentationEngine,
} from '../../core/presentation.js'

type EngineOptions = EngineSettings & { toggleFullscreen: () => Promise<void> }
export function usePresentationEngine({
  slideNumber,
  progress,
  transition,
  transitionSpeed,
  backgroundTransition,
  parallaxBackground,
  preloadIframes,
  toggleFullscreen,
}: EngineOptions) {
  const engine = useRef<PresentationEngine | null>(null)
  const settings = useRef<EngineSettings>({
    slideNumber,
    progress,
    transition,
    transitionSpeed,
    backgroundTransition,
    parallaxBackground,
    preloadIframes,
  })
  const [state, setState] = useState<EngineSnapshot>({
    isReady: false,
    currentIndex: 0,
    totalSlides: 0,
    slides: [],
    canPrevious: false,
    canNext: false,
    fragmentStep: 0,
    totalFragmentSteps: 0,
    fragmentRevision: 0,
  })
  const actions = useMemo(
    () => ({
      next: () => engine.current?.next(),
      previous: () => engine.current?.previous(),
      goTo: (index: number) => engine.current?.goTo(index),
      toggleFullscreen,
    }),
    [toggleFullscreen],
  )
  return { engine, settings, state, setState, actions }
}

type EngineEffects = EngineSettings & {
  root: RefObject<HTMLDivElement | null>
  viewport: RefObject<HTMLDivElement | null>
  layoutAnnotations: RefObject<(() => void) | null>
  engineRef: RefObject<PresentationEngine | null>
  settingsRef: RefObject<EngineSettings>
  setState: Dispatch<SetStateAction<EngineSnapshot>>
  registerFullscreen: () => () => void
  aspectRatio: AspectRatio
  initialSlide: number
  isFullscreen: boolean
  fullPage: boolean
  showToolbar: boolean
  blockBackgroundInteraction: boolean
  isReady: boolean
}
export function usePresentationEngineEffects({
  root,
  viewport,
  layoutAnnotations,
  engineRef,
  settingsRef,
  setState,
  registerFullscreen,
  slideNumber,
  progress,
  transition,
  transitionSpeed,
  backgroundTransition,
  parallaxBackground,
  preloadIframes,
  aspectRatio,
  initialSlide,
  isFullscreen,
  fullPage,
  showToolbar,
  blockBackgroundInteraction,
  isReady,
}: EngineEffects) {
  useEffect(() => {
    settingsRef.current = {
      slideNumber,
      progress,
      transition,
      transitionSpeed,
      backgroundTransition,
      parallaxBackground,
      preloadIframes,
    }
    engineRef.current?.configure(settingsRef.current)
  }, [
    slideNumber,
    progress,
    transition,
    transitionSpeed,
    backgroundTransition,
    parallaxBackground,
    preloadIframes,
    engineRef,
    settingsRef,
  ])

  useEffect(() => {
    const element = root.current!
    const instance = new RevealAdapter()
    engineRef.current = instance
    const unsubscribe = instance.subscribe((nextState) => {
      if (element.querySelector('[inert] :focus'))
        element.focus({ preventScroll: true })
      setState(nextState)
    })
    const resize = () => {
      instance.layout()
      layoutAnnotations.current?.()
    }
    const observer =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(resize)
        : undefined
    observer?.observe(viewport.current!)
    const unregisterFullscreen = registerFullscreen()
    void instance
      .initialize(viewport.current!, {
        aspectRatio,
        initialSlide,
        ...settingsRef.current,
      })
      .catch((error) => {
        if (engineRef.current === instance)
          console.error('Ramis.js initialization failed', error)
      })
    return () => {
      engineRef.current = null
      unregisterFullscreen()
      observer?.disconnect()
      unsubscribe()
      instance.destroy()
    }
  }, [
    aspectRatio,
    initialSlide,
    engineRef,
    settingsRef,
    root,
    viewport,
    layoutAnnotations,
    registerFullscreen,
    setState,
  ])

  useIsomorphicLayoutEffect(() => {
    engineRef.current?.layout()
    layoutAnnotations.current?.()
  }, [isFullscreen, fullPage, showToolbar, engineRef, layoutAnnotations])

  useIsomorphicLayoutEffect(() => {
    engineRef.current?.setBackgroundInteraction(blockBackgroundInteraction)
  }, [blockBackgroundInteraction, isReady, engineRef])
}
