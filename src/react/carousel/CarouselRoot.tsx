import { useIsomorphicLayoutEffect } from '../useIsomorphicLayoutEffect.js'
import { useCallback, useContext, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { OverlayDialog } from '../OverlayDialog.js'
import { isOverlayOpen, OverlaySurfaceContext, useOverlay } from '../overlay.js'
import { TabsVisibilityContext } from '../tabs/visibility.js'
import { ToolsContext } from '../tools/context.js'
import { getCarouselConfig } from './carouselConfig.js'
import type { CarouselProps, ExpandedDimensions } from './carouselConfig.js'
import { CarouselView } from './CarouselView.js'

export function CarouselRoot(props: CarouselProps) {
  const config = getCarouselConfig(props)
  const { expandable, label, style, className } = config
  const overlay = useOverlay()
  const surface = useContext(OverlaySurfaceContext)
  const tabVisible = useContext(TabsVisibilityContext)
  const tools = useContext(ToolsContext)
  const [token] = useState(() => Symbol())
  const inline = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const [inlineSize, setInlineSize] = useState<{
    width: number
    height: number
  }>()
  const expanded = isOverlayOpen(overlay.active, token)
  const { closeCarousel } = overlay

  // Keep the hydrated subtree mounted and move its wrapper for the dialog.
  const attachExpanded = useCallback((slot: HTMLDivElement | null) => {
    const node = host.current
    const destination = slot ?? inline.current
    if (node && destination && node.parentElement !== destination)
      destination.append(node)
  }, [])

  useIsomorphicLayoutEffect(() => {
    if (expandable) return () => closeCarousel(token)
  }, [expandable, closeCarousel, token])

  useIsomorphicLayoutEffect(() => {
    if (expanded && !tabVisible) closeCarousel(token)
  }, [expanded, tabVisible, closeCarousel, token])

  const lightboxStyle: CSSProperties & ExpandedDimensions = {
    '--ramis-carousel-expanded-max-width':
      style?.['--ramis-carousel-expanded-max-width'],
    '--ramis-carousel-expanded-max-height':
      style?.['--ramis-carousel-expanded-max-height'],
  }

  function expandCarousel(trigger: HTMLElement) {
    const carousel = trigger.closest<HTMLElement>('.ramis-carousel')
    if (!carousel || !inline.current) return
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
    overlay.openCarousel(token, trigger, surface, inline.current)
  }

  return (
    <>
      {/* Attach the dialog before the carousel measures its expanded layout. */}
      {expanded && overlay.active && (
        <OverlayDialog
          root={overlay.active.root}
          token={token}
          label={`Expanded ${label ?? 'Carousel'}`}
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
      <div ref={inline} className="ramis-carousel-slot">
        <div ref={host} className="ramis-carousel-host">
          <OverlaySurfaceContext.Provider value={expanded ? token : surface}>
            <CarouselView
              config={config}
              expand={expandable ? expandCarousel : undefined}
              expanded={expanded}
            />
          </OverlaySurfaceContext.Provider>
        </div>
        {expanded && inlineSize && (
          <div
            aria-hidden="true"
            className={['ramis-carousel', className].filter(Boolean).join(' ')}
            style={{ ...style, ...inlineSize, visibility: 'hidden' }}
          />
        )}
      </div>
    </>
  )
}
