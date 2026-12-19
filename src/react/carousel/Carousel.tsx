import { ChevronLeft, ChevronRight, Maximize, Pause, Play } from 'lucide-react'
import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { PresentationStyle } from '../appearance.js'
import { OverlayDialog } from '../OverlayDialog'
import {
  isOverlayOpen,
  OverlayContext,
  OverlaySurfaceContext,
  useOverlay,
  useOverlayState,
} from '../overlay'
import { ToolsContext } from '../tools/context'
import { TabsVisibilityContext } from '../tabs/visibility'
import { CarouselItem } from './CarouselItem'
import type { CarouselItemProps } from './CarouselItem'
import { useCarousel } from './useCarousel'

type ExpandedDimensions = {
  '--ramis-carousel-expanded-max-width'?: string
  '--ramis-carousel-expanded-max-height'?: string
}

export interface CarouselProps {
  children?: ReactNode
  variant?: 'overlay' | 'classic' | 'minimal'
  autoplay?: boolean
  interval?: number
  loop?: boolean
  arrows?: boolean
  dots?: boolean
  counter?: boolean
  playbackControls?: boolean
  expandable?: boolean
  draggable?: boolean
  className?: string
  style?: PresentationStyle & ExpandedDimensions
  'aria-label'?: string
}

const defaults = {
  overlay: { arrows: true, dots: false, counter: true, expandable: true },
  classic: { arrows: true, dots: true, counter: false, expandable: false },
  minimal: { arrows: false, dots: true, counter: false, expandable: false },
}
const defaultInterval = 5000

function itemsFrom(children: ReactNode): ReactElement<CarouselItemProps>[] {
  return (
    Children.map(children, (child) => {
      if (!isValidElement<CarouselItemProps>(child)) return null
      if (child.type === Fragment) return itemsFrom(child.props.children)
      return child.type === CarouselItem ? child : null
    })?.flat() ?? []
  )
}

export function Carousel(props: CarouselProps) {
  const overlay = useContext(OverlayContext)
  return overlay ? (
    <CarouselRoot {...props} />
  ) : (
    <StandaloneCarousel {...props} />
  )
}

function StandaloneCarousel(props: CarouselProps) {
  const root = useRef<HTMLDivElement>(null)
  const overlay = useOverlayState(root, undefined, false)
  return (
    <div ref={root} className="ramis-carousel-standalone" tabIndex={-1}>
      <OverlayContext.Provider value={overlay}>
        <CarouselRoot {...props} />
      </OverlayContext.Provider>
    </div>
  )
}

function CarouselRoot(props: CarouselProps) {
  const { variant = 'classic', expandable = defaults[variant].expandable } =
    props
  const overlay = useOverlay()
  const surface = useContext(OverlaySurfaceContext)
  const tabVisible = useContext(TabsVisibilityContext)
  const tools = useContext(ToolsContext)
  const [token] = useState(() => Symbol())
  const inline = useRef<HTMLDivElement | null>(null)
  const [inlineSize, setInlineSize] = useState<{
    width: number
    height: number
  }>()
  const [host] = useState(() => {
    if (typeof document === 'undefined') return null
    const node = document.createElement('div')
    node.className = 'ramis-carousel-host'
    return node
  })
  const expanded = isOverlayOpen(overlay.active, token)
  const { closeCarousel } = overlay

  // Keep the portal destination stable so moving it preserves arbitrary React state.
  const attachInline = useCallback(
    (slot: HTMLDivElement | null) => {
      inline.current = slot
      if (slot && host) slot.append(host)
    },
    [host],
  )
  const attachExpanded = useCallback(
    (slot: HTMLDivElement | null) => {
      if (!host) return
      if (slot) slot.append(host)
      else inline.current?.append(host)
    },
    [host],
  )

  useLayoutEffect(() => {
    if (expandable) return () => closeCarousel(token)
  }, [expandable, closeCarousel, token])

  useLayoutEffect(() => {
    if (expanded && !tabVisible) closeCarousel(token)
  }, [expanded, tabVisible, closeCarousel, token])

  const label = props['aria-label'] ?? 'Carousel'
  const lightboxStyle: CSSProperties & ExpandedDimensions = {
    '--ramis-carousel-expanded-max-width':
      props.style?.['--ramis-carousel-expanded-max-width'],
    '--ramis-carousel-expanded-max-height':
      props.style?.['--ramis-carousel-expanded-max-height'],
  }

  function expandCarousel(trigger: HTMLElement) {
    const carousel = trigger.closest<HTMLElement>('.ramis-carousel')
    if (!carousel) return
    // Reserve the inline layout while the live carousel is in the lightbox.
    const { width, height } = getComputedStyle(carousel)
    setInlineSize({
      width: width.endsWith('px')
        ? Number.parseFloat(width)
        : carousel.offsetWidth,
      height: height.endsWith('px')
        ? Number.parseFloat(height)
        : carousel.offsetHeight,
    })
    overlay.openCarousel(token, trigger, surface)
  }

  return (
    <>
      <div ref={attachInline} className="ramis-carousel-slot">
        {expanded && inlineSize && (
          <div
            aria-hidden="true"
            className={['ramis-carousel', props.className]
              .filter(Boolean)
              .join(' ')}
            style={{ ...props.style, ...inlineSize, visibility: 'hidden' }}
          />
        )}
      </div>
      {expanded && overlay.active && (
        <OverlayDialog
          root={overlay.active.root}
          token={token}
          label={`Expanded ${label}`}
          closeLabel="Close expanded carousel"
          className="ramis-carousel-expanded"
          style={lightboxStyle}
          appearanceSource={inline}
          current={overlay.active.token === token}
          laser={!!tools?.enabled && overlay.panelTool === 'laser'}
          close={overlay.close}
        >
          <div ref={attachExpanded} data-ramis-carousel-expanded />
        </OverlayDialog>
      )}
      {host &&
        createPortal(
          <OverlaySurfaceContext.Provider value={expanded ? token : surface}>
            <CarouselView
              {...props}
              expand={expandable ? expandCarousel : undefined}
              expanded={expanded}
            />
          </OverlaySurfaceContext.Provider>,
          host,
        )}
    </>
  )
}

function CarouselView({
  children,
  variant = 'classic',
  arrows = defaults[variant].arrows,
  dots = defaults[variant].dots,
  counter = defaults[variant].counter,
  autoplay = true,
  interval = defaultInterval,
  loop = true,
  playbackControls = true,
  draggable = true,
  className,
  style,
  'aria-label': label = 'Carousel',
  expand,
  expanded,
}: CarouselProps & {
  expand?: (trigger: HTMLElement) => void
  expanded: boolean
}) {
  const items = itemsFrom(children)
  const count = items.length
  const surface = useContext(OverlaySurfaceContext)
  const playbackId = useId()
  const playbackButton = useRef<HTMLButtonElement>(null)
  const region = useRef<HTMLDivElement>(null)
  const {
    viewport,
    selection,
    playing,
    willResume,
    toolActive,
    navigate,
    togglePlayback,
    suspend,
  } = useCarousel({
    region,
    playbackButton,
    count,
    autoplay,
    interval:
      Number.isFinite(interval) && interval >= 1 && interval <= 2_147_483_647
        ? Math.floor(interval)
        : defaultInterval,
    loop,
    draggable,
    surface,
  })
  const active = Math.min(selection.index, count - 1)
  const caption = items[active]?.props.caption
  const multiple = count > 1

  const previous = multiple && arrows && (
    <button
      type="button"
      className="ramis-carousel-control ramis-carousel-previous"
      data-ramis-carousel-control
      aria-label="Previous item"
      disabled={!selection.previous}
      onClick={() => navigate('previous')}
    >
      <ChevronLeft aria-hidden />
    </button>
  )
  const next = multiple && arrows && (
    <button
      type="button"
      className="ramis-carousel-control ramis-carousel-next"
      data-ramis-carousel-control
      aria-label="Next item"
      disabled={!selection.next}
      onClick={() => navigate('next')}
    >
      <ChevronRight aria-hidden />
    </button>
  )
  const pagination = multiple && dots && (
    <div
      className="ramis-carousel-dots"
      role="group"
      aria-label="Select carousel item"
    >
      {items.map((item, index) => (
        <button
          key={item.key}
          type="button"
          className="ramis-carousel-dot"
          data-ramis-carousel-control
          aria-label={`Go to item ${index + 1} of ${count}`}
          aria-current={index === active ? 'true' : undefined}
          onClick={() => navigate(index)}
        />
      ))}
    </div>
  )
  const playLabel = playing ? 'Pause autoplay' : 'Play autoplay'
  const temporary = !playing && willResume && !toolActive
  let playbackStatus = playing ? 'Autoplay playing' : 'Autoplay paused'
  if (toolActive)
    playbackStatus = 'Autoplay paused while an annotation tool is active'
  else if (temporary)
    playbackStatus =
      'Autoplay paused. Playback resumes when visible and interaction ends.'
  const playback = multiple && autoplay && playbackControls && (
    <button
      ref={playbackButton}
      type="button"
      className="ramis-carousel-control ramis-carousel-playback"
      data-ramis-carousel-control
      aria-label={playLabel}
      aria-describedby={playbackId}
      aria-disabled={toolActive || undefined}
      title={toolActive || temporary ? playbackStatus : playLabel}
      onClick={(event) => {
        // Safari can focus the carousel region on a button click.
        event.currentTarget.focus({ preventScroll: true })
        togglePlayback()
      }}
    >
      {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
    </button>
  )
  const actions = (playback || expand) && (
    <div className="ramis-carousel-actions">
      {playback}
      {expand && (
        <button
          type="button"
          className="ramis-carousel-control"
          data-ramis-carousel-control
          aria-label="Expand carousel"
          aria-haspopup="dialog"
          hidden={expanded}
          onClick={(event) => expand(event.currentTarget)}
        >
          <Maximize aria-hidden />
        </button>
      )}
    </div>
  )

  if (!count) return null
  return (
    <div
      ref={region}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      tabIndex={multiple ? -1 : undefined}
      className={['ramis-carousel', className].filter(Boolean).join(' ')}
      data-variant={variant}
      style={style}
      onClick={expanded ? (event) => event.stopPropagation() : undefined}
      onPointerOver={(event) => {
        // Approaching the playback button keeps its Pause action available.
        if (event.pointerType === 'mouse' && event.target instanceof Node)
          suspend('hovered', !playbackButton.current?.contains(event.target))
      }}
      onPointerOut={(event) => {
        if (
          event.pointerType === 'mouse' &&
          (!(event.relatedTarget instanceof Node) ||
            !event.currentTarget.contains(event.relatedTarget))
        )
          suspend('hovered', false)
      }}
      onFocus={(event) => {
        suspend('focused', !playbackButton.current?.contains(event.target))
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          suspend('focused', false)
      }}
    >
      <div className="ramis-carousel-frame">
        <div
          className="ramis-carousel-viewport"
          ref={viewport}
          data-draggable={(draggable && multiple) || undefined}
        >
          <div className="ramis-carousel-track">
            {items.map((item, index) => (
              <div
                key={item.key}
                role="group"
                aria-roledescription="slide"
                aria-label={`${index + 1} of ${count}`}
                aria-hidden={active !== index || undefined}
                ref={(node) => {
                  node?.toggleAttribute('inert', active !== index)
                }}
                className="ramis-carousel-slide"
              >
                {item}
              </div>
            ))}
          </div>
        </div>
        {variant === 'overlay' && (
          <>
            {previous}
            {next}
            {actions}
          </>
        )}
      </div>
      {(pagination ||
        (variant !== 'overlay' && (previous || next || actions))) && (
        <div className="ramis-carousel-controls">
          {variant !== 'overlay' && previous}
          {pagination}
          {variant !== 'overlay' && (
            <>
              {next}
              {actions}
            </>
          )}
        </div>
      )}
      {(counter || items.some((item) => item.props.caption != null)) && (
        <div className="ramis-carousel-footer">
          {counter && (
            <span className="ramis-carousel-counter">
              {active + 1} / {count}
            </span>
          )}
          {counter && caption != null && <span aria-hidden="true">·</span>}
          {caption != null && (
            <div className="ramis-carousel-caption">{caption}</div>
          )}
        </div>
      )}
      {playback && (
        <span id={playbackId} className="ramis:sr-only">
          {playbackStatus}
        </span>
      )}
    </div>
  )
}
