import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect.js'
import { useContext, useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  AutoHighlightThemeContext,
  MarkdownStatusContext,
  PluginInstancesContext,
  SlideContentPluginsContext,
} from './pluginContext.js'
import { keyPluginChildren } from './mapChildren.js'
import type { MathInstance } from '../math/types.js'
import type { MarkdownInstance } from '../markdown/types.js'
import type { HighlightInstance } from '../highlight/types.js'
import type { ReactElement, ReactNode } from 'react'
import type {
  SlideMetadata,
  Transition,
  TransitionSpeed,
} from '../core/presentation.js'
import { AppearanceContext, resolveAppearance } from './appearance.js'
import type { PresentationStyle, PresentationTheme } from './appearance.js'
import { SlideActivity } from './slideActivity.js'
import { cssTokenValue, resolveTypography } from './slideStyling.js'
import type { PresentationTypography, SlideDefaults } from './slideStyling.js'

export interface SlideProps
  extends SlideMetadata, PresentationTheme, SlideDefaults {
  children?: ReactNode
  markdown?: boolean
  className?: string
  typography?: PresentationTypography | null
  autoAnimate?: boolean
  autoAnimateDuration?: number
  autoAnimateEasing?: string
  autoAnimateId?: string
  autoAnimateRestart?: boolean
  transition?: Transition
  transitionSpeed?: TransitionSpeed
  backgroundTransition?: Transition
}

const verticalAlignment = {
  top: 'flex-start',
  center: 'center',
  bottom: 'flex-end',
  'space-between': 'space-between',
  'space-around': 'space-around',
  'space-evenly': 'space-evenly',
}

export function Slide({
  children,
  markdown = false,
  title,
  id,
  className,
  align,
  valign,
  padding,
  gap,
  textAlign,
  typography,
  autoAnimate,
  autoAnimateDuration,
  autoAnimateEasing,
  autoAnimateId,
  autoAnimateRestart,
  transition,
  transitionSpeed,
  backgroundTransition,
  ...theme
}: SlideProps): ReactElement {
  const instances = useContext(PluginInstancesContext)
  const markdownStatus = useContext(MarkdownStatusContext)
  const transformsSlideContent = useContext(SlideContentPluginsContext)
  const jsxContent = useMemo(
    () => (transformsSlideContent ? keyPluginChildren(children) : children),
    [children, transformsSlideContent],
  )
  const candidate = [...(instances?.entries() ?? [])].find(
    ([plugin]) => plugin.id === 'math',
  )?.[1]
  const math =
    candidate && 'renderChildren' in candidate && 'refresh' in candidate
      ? (candidate as MathInstance)
      : undefined
  useEffect(() => {
    math?.refresh()
  }, [math, children])
  const markdownCandidate = [...(instances?.entries() ?? [])].find(
    ([plugin]) => plugin.id === 'markdown',
  )?.[1]
  const markdownPlugin =
    markdownCandidate &&
    'render' in markdownCandidate &&
    'refresh' in markdownCandidate
      ? (markdownCandidate as MarkdownInstance)
      : undefined
  useEffect(() => {
    if (markdown) markdownPlugin?.refresh()
  }, [markdown, markdownPlugin, children, math])
  const highlightCandidate = [...(instances?.entries() ?? [])].find(
    ([plugin]) => plugin.id === 'highlight',
  )?.[1]
  const highlight =
    highlightCandidate &&
    'renderChildren' in highlightCandidate &&
    'renderCode' in highlightCandidate
      ? (highlightCandidate as HighlightInstance)
      : undefined
  const rawContent = useMemo(() => {
    if (markdown && typeof children === 'string') {
      if (markdownPlugin) return markdownPlugin.render(children, math)
      if (markdownStatus === 'pending')
        return <span role="status">Loading Markdown…</span>
      return children
    }
    return math ? math.renderChildren(jsxContent) : jsxContent
  }, [children, jsxContent, markdown, markdownPlugin, markdownStatus, math])
  const [autoTheme, setAutoTheme] = useState<'github' | 'github-dark'>('github')
  const content = useMemo(
    () => highlight?.renderChildren(rawContent, autoTheme) ?? rawContent,
    [highlight, rawContent, autoTheme],
  )
  const inherited = useContext(AppearanceContext)
  useEffect(() => {
    highlight?.refresh()
  }, [
    highlight,
    children,
    markdownPlugin,
    math,
    typography,
    inherited.typography,
    autoTheme,
  ])
  const defaults = inherited.slideDefaults
  const slideKey = useId()
  const source = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (highlight?.theme !== 'auto' || !source.current) return
    return highlight.observeTheme?.(source.current, setAutoTheme)
  }, [highlight])
  const resolved = resolveAppearance(
    inherited,
    textAlign === undefined
      ? theme
      : {
          ...theme,
          style: {
            ...theme.style,
            textAlign: theme.style?.textAlign ?? textAlign,
          },
        },
  )
  const horizontal = align ?? defaults?.align
  const vertical = valign ?? defaults?.valign
  const inset = padding ?? defaults?.padding
  const spacing = gap ?? defaults?.gap
  const hasLayout = [horizontal, vertical, inset, spacing].some(
    (value) => value !== undefined,
  )
  const typographyStyle = resolveTypography(inherited.typography, typography)
  // Typography can replace theme defaults while nearer inline styles still win.
  const themeStyle = { ...resolved.themeStyle }
  if (typographyStyle?.['--ramis-typography-color'] !== undefined)
    delete themeStyle.color
  if (typographyStyle?.['--ramis-typography-font-family'] !== undefined)
    delete themeStyle.fontFamily
  const appearance = {
    ...resolved,
    style: { ...themeStyle, ...resolved.style },
  }
  const style: PresentationStyle = {
    ...typographyStyle,
    '--ramis-slide-default-text-align':
      defaults?.textAlign === undefined
        ? undefined
        : cssTokenValue(defaults.textAlign),
    ...(hasLayout && {
      '--ramis-slide-layout-justify': verticalAlignment[vertical ?? 'top'],
      '--ramis-slide-layout-padding': cssTokenValue(inset ?? 0, true),
      '--ramis-slide-layout-gap': cssTokenValue(spacing ?? 0, true),
    }),
    ...appearance.style,
  }
  const background = appearance.background ?? undefined
  const image = background?.image !== undefined ? background : undefined
  const video = background?.video !== undefined ? background : undefined
  const iframe = background?.iframe !== undefined ? background : undefined
  const interactive = !!(iframe?.iframe && iframe.interactive)
  useIsomorphicLayoutEffect(() => {
    source.current?.toggleAttribute('inert', interactive)
  }, [interactive])
  return (
    <section
      data-ramis-slide={slideKey}
      aria-label={title}
      id={id}
      data-auto-animate={autoAnimate ? '' : undefined}
      data-auto-animate-duration={autoAnimateDuration}
      data-auto-animate-easing={autoAnimateEasing}
      data-auto-animate-id={autoAnimateId}
      data-auto-animate-restart={autoAnimateRestart ? '' : undefined}
      data-transition={transition}
      data-transition-speed={transitionSpeed}
      data-background-color={background?.color}
      data-background-gradient={background?.gradient}
      data-background-image={image?.image}
      data-background-video={
        typeof video?.video === 'string' ? video.video : video?.video.join(',')
      }
      data-background-video-loop={video?.loop ? '' : undefined}
      data-background-video-muted={video?.muted ? '' : undefined}
      data-background-iframe={iframe?.iframe}
      data-background-interactive={interactive ? '' : undefined}
      data-background-size={image?.size ?? video?.size}
      data-background-position={image?.position}
      data-background-repeat={image?.repeat}
      data-background-opacity={
        image?.opacity ?? video?.opacity ?? iframe?.opacity
      }
      data-background-transition={backgroundTransition}
      data-preload={iframe?.preload ? '' : undefined}
    >
      <div
        ref={source}
        className={className}
        data-ramis-layout={hasLayout ? (horizontal ?? 'stretch') : undefined}
        data-ramis-typography={typographyStyle ? '' : undefined}
        data-ramis-default-text-align={
          defaults?.textAlign !== undefined || undefined
        }
        style={style}
      >
        <AppearanceContext.Provider value={{ ...appearance, source }}>
          <AutoHighlightThemeContext.Provider value={autoTheme}>
            <SlideActivity slideKey={slideKey}>{content}</SlideActivity>
          </AutoHighlightThemeContext.Provider>
        </AppearanceContext.Provider>
      </div>
    </section>
  )
}
