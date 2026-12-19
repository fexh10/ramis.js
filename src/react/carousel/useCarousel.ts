import Autoplay from 'embla-carousel-autoplay'
import useEmblaCarousel from 'embla-carousel-react'
import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { RefObject } from 'react'
import { PresentationContext } from '../context'
import { OverlayContext } from '../overlay'
import { TabsVisibilityContext } from '../tabs/visibility'
import { ToolsContext } from '../tools/context'

const motionQuery = '(prefers-reduced-motion: reduce)'
const interactiveContent =
  'a[href],button,input,textarea,select,summary,video,audio,[tabindex],[contenteditable]:not([contenteditable="false"]),[role="button"],[role="link"],[role="slider"],[role="menu"],[role="tablist"],[role="listbox"],[role="combobox"],[role="grid"],[role="tree"]'

// Some native effects start visible or hide their content after a step.
const hiddenFragment = [
  '.fragment.fade-out.visible',
  '.fragment:is(.current-visible, .fade-in-then-out):not(.current-fragment)',
  '.fragment:not(.visible, .custom, .grow, .shrink, .strike, .fade-out, .semi-fade-out, .highlight, .highlight-current, .highlight-red, .highlight-green, .highlight-blue, .highlight-current-red, .highlight-current-green, .highlight-current-blue)',
].join(',')

function isVisibleOnSlide(element: HTMLElement) {
  const slide = element.closest(
    '.ramis-canvas > section[data-ramis-slide].present',
  )
  const hidden = element.closest(hiddenFragment)
  return !!slide && !slide.contains(hidden)
}

interface CarouselOptions {
  region: RefObject<HTMLDivElement | null>
  playbackButton: RefObject<HTMLButtonElement | null>
  count: number
  autoplay: boolean
  interval: number
  loop: boolean
  draggable: boolean
  surface: symbol | null
}

export function useCarousel({
  region,
  playbackButton,
  count,
  autoplay,
  interval,
  loop,
  draggable,
  surface,
}: CarouselOptions) {
  const presentation = useContext(PresentationContext)
  const overlay = useContext(OverlayContext)
  const tools = useContext(ToolsContext)
  const tabVisible = useContext(TabsVisibilityContext)
  const activeSurface = overlay?.active?.token ?? null
  const toolActive =
    !!tools?.enabled &&
    (surface ? overlay?.panelTool === 'laser' : tools.activeTool !== 'pointer')
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      !!window.matchMedia?.(motionQuery).matches,
  )
  const [preference, setPreference] = useState<'default' | 'play' | 'pause'>(
    'default',
  )
  const permitted =
    preference === 'play' || (preference === 'default' && !reducedMotion)
  const [playing, setPlaying] = useState(false)
  const [selection, setSelection] = useState({
    index: 0,
    previous: false,
    next: false,
  })
  const interaction = useRef({
    index: 0,
    hovered: false,
    focused: false,
    dragging: false,
    intersecting: false,
    visible: false,
    toolActive: false,
    permitted: false,
    surface,
  })

  const watchDrag = useCallback(
    (_api: unknown, event: MouseEvent | TouchEvent) => {
      const current = interaction.current
      if (
        !current.visible ||
        current.toolActive ||
        !(event.target instanceof Element)
      )
        return false
      if (event.target.closest('.ramis-carousel') !== region.current)
        return false
      const item = event.target.closest('.ramis-carousel-slide')
      const control = event.target.closest(interactiveContent)
      return !control || control === item || !item?.contains(control)
    },
    [region],
  )
  const watchResize = useCallback(() => interaction.current.visible, [])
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
  const [viewport, api] = useEmblaCarousel(
    {
      active: typeof IntersectionObserver === 'function',
      loop,
      watchDrag: draggable && count > 1 && watchDrag,
      watchFocus: false,
      watchResize: typeof ResizeObserver === 'function' && watchResize,
    },
    plugins,
  )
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
  }, [api, loop])

  useEffect(() => {
    const media = window.matchMedia?.(motionQuery)
    const update = () => setReducedMotion(!!media?.matches)
    media?.addEventListener('change', update)
    return () => media?.removeEventListener('change', update)
  }, [])

  useLayoutEffect(() => {
    if (!api) return
    function sync() {
      if (!api || !interaction.current.visible) return
      const index = api.selectedScrollSnap()
      interaction.current.index = index
      const currentSlide = api.slideNodes()[index]
      const focused = document.activeElement
      const focusedSlide = focused?.closest('.ramis-carousel-slide')
      const previous = api.canScrollPrev()
      const next = api.canScrollNext()
      if (
        (focusedSlide?.parentElement === api.containerNode() &&
          focusedSlide !== currentSlide) ||
        (focused?.closest('.ramis-carousel') === region.current &&
          ((!previous && focused?.matches('.ramis-carousel-previous')) ||
            (!next && focused?.matches('.ramis-carousel-next'))))
      )
        region.current?.focus({ preventScroll: true })
      setSelection((current) =>
        current.index === index &&
        current.previous === previous &&
        current.next === next
          ? current
          : { index, previous, next },
      )
    }
    function reinitialized() {
      interaction.current.dragging = false
      sync()
      setPlaying(!!api?.plugins()?.autoplay?.isPlaying())
      reconcile()
    }
    function dragging() {
      interaction.current.dragging = true
      reconcile()
    }
    function released() {
      interaction.current.dragging = false
      reconcile()
    }
    function cancelDrag() {
      if (interaction.current.dragging) api?.reInit()
    }
    const started = () => setPlaying(true)
    const stopped = () => setPlaying(false)
    // Stop before Embla snapshots its playback state on document visibility changes.
    document.addEventListener('visibilitychange', reconcile, true)
    window.addEventListener('blur', cancelDrag)
    api
      .on('select', sync)
      .on('reInit', reinitialized)
      .on('pointerDown', dragging)
      .on('pointerUp', released)
      .on('autoplay:play', started)
      .on('autoplay:stop', stopped)

    const observer =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(([entry]) => {
            interaction.current.intersecting =
              entry.isIntersecting &&
              entry.intersectionRect.width > 0 &&
              entry.intersectionRect.height > 0
            reconcile()
          })
        : undefined
    observer?.observe(api.rootNode())
    reinitialized()
    return () => {
      observer?.disconnect()
      document.removeEventListener('visibilitychange', reconcile, true)
      window.removeEventListener('blur', cancelDrag)
      api
        .off('select', sync)
        .off('reInit', reinitialized)
        .off('pointerDown', dragging)
        .off('pointerUp', released)
        .off('autoplay:play', started)
        .off('autoplay:stop', stopped)
      api.plugins()?.autoplay?.stop()
    }
  }, [api, reconcile, region])

  useLayoutEffect(() => {
    if (!api) return
    const current = interaction.current
    const visible =
      tabVisible &&
      activeSurface === surface &&
      (!presentation ||
        (presentation.isReady &&
          (surface !== null || isVisibleOnSlide(api.rootNode()))))
    const moved = current.surface !== surface
    const resume = visible && (!current.visible || moved)
    const cancelDrag = current.dragging && (!visible || toolActive || moved)
    if (!visible || moved) {
      current.hovered = false
      current.focused = false
    }
    if (resume) {
      current.hovered =
        !!window.matchMedia?.('(any-hover: hover)').matches &&
        !!region.current?.matches(':hover') &&
        !playbackButton.current?.matches(':hover')
      current.focused =
        !!region.current?.contains(document.activeElement) &&
        !playbackButton.current?.contains(document.activeElement)
    }
    Object.assign(current, {
      visible,
      toolActive,
      permitted: autoplay && permitted,
      surface,
    })
    // Hidden surfaces can have zero-width snaps. Restore the last visible item.
    if (resume || cancelDrag) api.reInit({ startIndex: current.index })
    reconcile()
  }, [
    api,
    activeSurface,
    surface,
    presentation,
    toolActive,
    tabVisible,
    autoplay,
    permitted,
    reconcile,
    region,
    playbackButton,
  ])

  function navigate(destination: 'previous' | 'next' | number) {
    if (!api || !interaction.current.visible || interaction.current.toolActive)
      return
    if (destination === 'previous' && !api.canScrollPrev()) return
    if (destination === 'next' && !api.canScrollNext()) return
    if (
      typeof destination === 'number' &&
      destination === api.selectedScrollSnap()
    )
      return
    api.plugins()?.autoplay?.stop()
    if (destination === 'previous') api.scrollPrev(reducedMotion)
    else if (destination === 'next') api.scrollNext(reducedMotion)
    else api.scrollTo(destination, reducedMotion)
    reconcile()
  }

  const atEnd = !loop && count > 1 && selection.index === count - 1
  const willResume = permitted && !atEnd

  function togglePlayback() {
    if (toolActive) return
    if (api?.plugins()?.autoplay?.isPlaying()) {
      setPreference('pause')
      return
    }
    if (atEnd) navigate(0)
    setPreference('play')
  }

  function suspend(reason: 'hovered' | 'focused', value: boolean) {
    interaction.current[reason] = value
    reconcile()
  }

  return {
    viewport,
    selection,
    playing,
    willResume,
    toolActive,
    navigate,
    togglePlayback,
    suspend,
  }
}
