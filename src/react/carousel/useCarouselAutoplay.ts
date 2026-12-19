import Autoplay from 'embla-carousel-autoplay'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Dispatch, RefObject, SetStateAction } from 'react'
import type {
  CarouselApi,
  CarouselInteraction,
} from './useCarouselVisibility.js'

const motionQuery = '(prefers-reduced-motion: reduce)'

interface CarouselAutoplayOptions {
  autoplay: boolean
  count: number
  interval: number
  loop: boolean
}

export function useCarouselAutoplay({
  autoplay,
  count,
  interval,
  loop,
}: CarouselAutoplayOptions) {
  const [reducedMotion, setReducedMotion] = useState<boolean>()
  const [preference, setPreference] = useState<'default' | 'play' | 'pause'>(
    'default',
  )
  const permitted =
    preference === 'play' ||
    (preference === 'default' && reducedMotion === false)
  const [playing, setPlaying] = useState(false)
  const plugins = useMemo(
    () =>
      autoplay && count > 1
        ? [
            Autoplay({
              delay: interval,
              jump: reducedMotion,
              playOnInit: false,
              stopOnFocusIn: false,
              stopOnLastSnap: !loop,
            }),
          ]
        : [],
    [autoplay, count, interval, reducedMotion, loop],
  )
  return {
    plugins,
    reducedMotion,
    setReducedMotion,
    permitted,
    playing,
    setPlaying,
    setPreference,
  }
}

export function useCarouselPlayback(
  api: CarouselApi,
  interaction: RefObject<CarouselInteraction>,
  loop: boolean,
  setReducedMotion: Dispatch<SetStateAction<boolean | undefined>>,
) {
  const reconcile = useCallback(() => {
    if (!api) return
    const current = interaction.current
    const player = api.plugins()?.autoplay
    if (!player) return
    const shouldPlay =
      current.permitted &&
      current.visible &&
      current.intersecting &&
      !current.toolActive &&
      !current.hovered &&
      !current.focused &&
      !current.dragging &&
      document.visibilityState !== 'hidden' &&
      api.scrollSnapList().length > 1 &&
      (loop || api.canScrollNext())
    if (shouldPlay && !player.isPlaying()) player.play()
    if (!shouldPlay && player.isPlaying()) player.stop()
  }, [api, interaction, loop])

  useEffect(() => {
    const media = window.matchMedia?.(motionQuery)
    const update = () => setReducedMotion(!!media?.matches)
    update()
    media?.addEventListener('change', update)
    return () => media?.removeEventListener('change', update)
  }, [setReducedMotion])

  return reconcile
}
