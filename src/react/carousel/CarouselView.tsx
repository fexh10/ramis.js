import {
  Children,
  Fragment,
  isValidElement,
  useContext,
  useId,
  useRef,
} from 'react'
import type { ReactElement, ReactNode } from 'react'
import { OverlaySurfaceContext } from '../overlay.js'
import type { CarouselConfig } from './carouselConfig.js'
import {
  CarouselControls,
  getCarouselPlaybackText,
} from './CarouselControls.js'
import { CarouselItem } from './CarouselItem.js'
import type { CarouselItemProps } from './CarouselItem.js'
import { useCarousel } from './useCarousel.js'

function itemsFrom(children: ReactNode): ReactElement<CarouselItemProps>[] {
  return (
    Children.map(children, (child) => {
      if (!isValidElement<CarouselItemProps>(child)) return null
      if (child.type === Fragment) return itemsFrom(child.props.children)
      return child.type === CarouselItem ? child : null
    })?.flat() ?? []
  )
}

export function CarouselView({
  config,
  expand,
  expanded,
}: {
  config: CarouselConfig
  expand?: (trigger: HTMLElement) => void
  expanded: boolean
}) {
  const {
    children,
    variant,
    counter,
    autoplay,
    playbackControls,
    interval,
    loop,
    draggable,
    className,
    style,
    label,
  } = config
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
    interval,
    loop,
    draggable,
    surface,
  })
  const active = Math.min(selection.index, count - 1)
  const caption = items[active]?.props.caption
  const multiple = count > 1

  const playback =
    multiple && autoplay && playbackControls
      ? getCarouselPlaybackText(playing, willResume, toolActive)
      : undefined
  const controls = {
    config,
    items,
    active,
    selection,
    playbackId,
    playbackButton,
    playback,
    navigate,
    togglePlayback,
    expand,
    expanded,
  }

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
      data-expanded={expanded || undefined}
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
        {variant === 'overlay' && <CarouselControls {...controls} inFrame />}
      </div>
      <CarouselControls {...controls} />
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
          {playback.description}
        </span>
      )}
    </div>
  )
}
