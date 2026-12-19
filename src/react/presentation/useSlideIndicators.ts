import { useIsomorphicLayoutEffect } from '../useIsomorphicLayoutEffect.js'
import type { RefObject, ReactNode } from 'react'
import type { SlideNumber } from '../../core/presentation.js'
import type { PresentationStyle, PresentationTheme } from '../appearance.js'

const indicatorProperties = [
  '--ramis-slide-number-color',
  '--ramis-slide-number-font-family',
  '--ramis-slide-number-font-size',
  '--ramis-slide-number-font-weight',
  '--ramis-slide-number-offset',
  '--ramis-slide-number-offset-x',
  '--ramis-slide-number-offset-y',
  '--ramis-progress-track-color',
  '--ramis-progress-height',
]

export function useSlideIndicators({
  viewport,
  activeElement,
  children,
  className,
  isFullscreen,
  presentationTheme,
  progress,
  slideNumber,
  currentIndex,
  isReady,
  style,
  resolvedTheme,
}: {
  viewport: RefObject<HTMLDivElement | null>
  activeElement: HTMLElement | undefined
  children: ReactNode
  className: string
  isFullscreen: boolean
  presentationTheme: PresentationTheme | undefined
  progress: boolean
  slideNumber: SlideNumber
  currentIndex: number
  isReady: boolean
  style: PresentationStyle | undefined
  resolvedTheme: string
}) {
  useIsomorphicLayoutEffect(() => {
    const element = viewport.current
    if (!element || !isReady || (!slideNumber && !progress)) return
    const content = activeElement?.firstElementChild
    if (!content) return
    const applied: string[] = []
    const indicator = element.querySelector<HTMLElement>(':scope > .progress')
    const clear = () => {
      for (const property of applied) element.style.removeProperty(property)
      applied.length = 0
      indicator?.style.removeProperty('--ramis-active-slide-accent')
      indicator?.style.removeProperty('--ramis-active-slide-progress-color')
      indicator?.removeAttribute('data-ramis-slide-progress-color')
    }
    const apply = () => {
      clear()
      const resolved = getComputedStyle(content)
      const inherited = getComputedStyle(element)
      // The native indicators sit beside the canvas and inherit from the viewport.
      for (const property of indicatorProperties) {
        const value = resolved.getPropertyValue(property)
        if (!value || value === inherited.getPropertyValue(property)) continue
        element.style.setProperty(property, value)
        applied.push(property)
      }
      indicator?.style.setProperty(
        '--ramis-active-slide-accent',
        resolved.getPropertyValue('--ramis-accent-color'),
      )
      const progressColor = resolved.getPropertyValue('--ramis-progress-color')
      if (
        indicator &&
        progressColor !== inherited.getPropertyValue('--ramis-progress-color')
      ) {
        indicator.style.setProperty(
          '--ramis-active-slide-progress-color',
          progressColor,
        )
        indicator.setAttribute('data-ramis-slide-progress-color', '')
      }
    }
    apply()
    const observer = new MutationObserver(apply)
    // Ancestor selectors can affect the active slide. Skip our own viewport style writes.
    for (
      let source: Element | null = content;
      source;
      source = source.parentElement
    ) {
      observer.observe(source, {
        attributes: true,
        attributeFilter: source === element ? ['class'] : ['class', 'style'],
      })
      if (source === element.parentElement) break
    }
    return () => {
      observer.disconnect()
      clear()
    }
  }, [
    activeElement,
    children,
    className,
    isFullscreen,
    presentationTheme,
    progress,
    slideNumber,
    currentIndex,
    isReady,
    style,
    resolvedTheme,
    viewport,
  ])
}
