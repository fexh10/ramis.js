import { ChevronLeft, ChevronRight, Maximize, Pause, Play } from 'lucide-react'
import type { ReactElement, RefObject } from 'react'
import type { CarouselConfig } from './carouselConfig.js'
import type { CarouselItemProps } from './CarouselItem.js'

interface CarouselControlsProps {
  config: CarouselConfig
  items: ReactElement<CarouselItemProps>[]
  active: number
  selection: { previous: boolean; next: boolean }
  playbackId: string
  playbackButton: RefObject<HTMLButtonElement | null>
  playback?: ReturnType<typeof getCarouselPlaybackText>
  inFrame?: boolean
  navigate: (destination: 'previous' | 'next' | number) => void
  togglePlayback: () => void
  expand?: (trigger: HTMLElement) => void
  expanded: boolean
}

export function getCarouselPlaybackText(
  playing: boolean,
  willResume: boolean,
  toolActive: boolean,
) {
  const playLabel = playing ? 'Pause autoplay' : 'Play autoplay'
  const temporary = !playing && willResume && !toolActive
  let playbackStatus = playing ? 'Autoplay playing' : 'Autoplay paused'
  if (toolActive)
    playbackStatus = 'Autoplay paused while an annotation tool is active'
  else if (temporary)
    playbackStatus =
      'Autoplay paused. Playback resumes when visible and interaction ends.'
  return {
    playing,
    toolActive,
    label: playLabel,
    description: playbackStatus,
    title: toolActive || temporary ? playbackStatus : playLabel,
  }
}

export function CarouselControls({
  config,
  items,
  active,
  selection,
  playbackId,
  playbackButton,
  playback,
  inFrame = false,
  navigate,
  togglePlayback,
  expand,
  expanded,
}: CarouselControlsProps) {
  const { arrows, dots, variant } = config
  const count = items.length
  const multiple = count > 1

  const showActions = (variant === 'overlay') === inFrame
  const showArrows = showActions && multiple && arrows
  const previous = showArrows && (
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
  const next = showArrows && (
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
  const pagination = !inFrame && multiple && dots && (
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
  const playbackControl = showActions && playback && (
    <button
      ref={playbackButton}
      type="button"
      className="ramis-carousel-control ramis-carousel-playback"
      data-ramis-carousel-control
      aria-label={playback.label}
      aria-describedby={playbackId}
      aria-disabled={playback.toolActive || undefined}
      title={playback.title}
      onClick={(event) => {
        // Safari can focus the carousel region on a button click.
        event.currentTarget.focus({ preventScroll: true })
        togglePlayback()
      }}
    >
      {playback.playing ? <Pause aria-hidden /> : <Play aria-hidden />}
    </button>
  )
  const actions = showActions && (playbackControl || expand) && (
    <div className="ramis-carousel-actions">
      {playbackControl}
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

  if (inFrame)
    return (
      <>
        {previous}
        {next}
        {actions}
      </>
    )
  if (!pagination && !previous && !next && !actions) return null
  return (
    <div className="ramis-carousel-controls">
      {previous}
      {pagination}
      {next}
      {actions}
    </div>
  )
}
