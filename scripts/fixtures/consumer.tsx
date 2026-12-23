import type { ReactElement } from 'react'
import * as React from 'react'
import {
  Box,
  Carousel,
  CarouselItem,
  Column,
  Grid,
  Presentation,
  Row,
  Slide,
  Spacer,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  presentationThemes,
  usePresentation,
} from 'ramisjs'
import type * as Ramis from 'ramisjs'
import type {
  BoxProps,
  ColumnProps,
  GridProps,
  LayoutProps,
  PresentationKeyboardShortcuts,
  PresentationStyle,
  PresentationTheme,
  PresentationToolsOptions,
  PresentationTypography,
  RowProps,
  SlideBackground,
  SlideDefaults,
  SpacerProps,
  TypographyElementStyle,
  TypographyStyle,
} from 'ramisjs'
import {
  Code,
  createHighlight,
  Markdown,
  MarkdownSlides,
  Math,
  usePlugin,
} from 'ramisjs/plugins'
import type {
  RamisPlugin,
  RamisPluginContext,
  RamisPluginError,
} from 'ramisjs/plugins'
import type * as Plugins from 'ramisjs/plugins'
import 'ramisjs/styles.css'

// @ts-expect-error The package declares only its own stylesheet subpath.
import 'ramisjs/missing.css'

// @ts-expect-error The engine adapter contract is private.
export type { PresentationEngine } from 'ramisjs'

// @ts-expect-error The Reveal adapter is private to Ramis.
export type { RevealAdapter } from 'ramisjs/plugins'

const fixturePlugin = {
  id: 'packed-fixture',
  async load(signal) {
    signal.throwIfAborted()
    return {
      message: 'Hello from a plugin',
      initialize({ invalidate }: RamisPluginContext) {
        invalidate()
      },
    }
  },
} satisfies RamisPlugin

export function PluginsConsumer() {
  const descriptor = [fixturePlugin] as const
  const onPluginError = ({ pluginId, error }: RamisPluginError) => {
    void [pluginId, error]
  }
  return (
    <Presentation plugins={descriptor} onPluginError={onPluginError}>
      <Slide>
        <PluginContent />
      </Slide>
    </Presentation>
  )
}

function PluginContent() {
  const instance = usePlugin(fixturePlugin)
  const value: string | undefined = instance?.message
  // @ts-expect-error The hook preserves only the properties of the actual instance.
  void instance?.unknownMethod
  return <p>{value}</p>
}

type AnyExports<Exports> = {
  [Name in keyof Exports]: 0 extends 1 & Exports[Name] ? Name : never
}[keyof Exports]
type ExpectNever<T extends never> = T
export type PublicValuesAreTyped = ExpectNever<AnyExports<typeof Ramis>>
export type PluginValuesAreTyped = ExpectNever<AnyExports<typeof Plugins>>
export type ConfigurationIsTyped = ExpectNever<
  AnyExports<{
    background: SlideBackground
    style: PresentationStyle
    theme: PresentationTheme
    tools: PresentationToolsOptions
    keyboardShortcuts: PresentationKeyboardShortcuts
    layout: LayoutProps
    box: BoxProps
    row: RowProps
    column: ColumnProps
    grid: GridProps
    spacer: SpacerProps
    slideDefaults: SlideDefaults
    typography: PresentationTypography
    typographyStyle: TypographyStyle
    typographyElement: TypographyElementStyle
  }>
>
type Expect<T extends true> = T
type ComponentReturns = ReturnType<
  | typeof Ramis.Carousel
  | typeof Ramis.CarouselItem
  | typeof Ramis.Fragment
  | typeof Ramis.Highlight
  | typeof Ramis.InfoTrigger
  | typeof Ramis.Presentation
  | typeof Ramis.Slide
  | typeof Ramis.SlideGroup
  | typeof Ramis.Tabs
  | typeof Ramis.TabsList
  | typeof Ramis.TabsTrigger
  | typeof Ramis.TabsContent
>
export type ComponentsReturnElements = Expect<
  ComponentReturns extends ReactElement ? true : false
>
export type DetailPanelReturnsAnOptionalElement = Expect<
  ReturnType<typeof Ramis.DetailPanel> extends ReactElement | null
    ? null extends ReturnType<typeof Ramis.DetailPanel>
      ? true
      : false
    : false
>
type NavigationIndex = Parameters<ReturnType<typeof usePresentation>['goTo']>[0]
export type NavigationIndexIsNumeric = Expect<
  NavigationIndex extends number ? true : false
>

const background = {
  video: ['/demo.webm'],
  muted: true,
} satisfies SlideBackground
const style: PresentationStyle = { '--ramis-accent-color': '#345678' }
const theme = {
  ...presentationThemes.midnight,
  background,
  style,
} satisfies PresentationTheme
const tools = {
  enabled: true,
  laser: { lingerDuration: 250 },
  pen: { color: '#123456', thickness: 4 },
} satisfies PresentationToolsOptions
const keyboardShortcuts = {
  next: ['J', 'ArrowRight'],
  toggleFullscreen: 'Shift+F',
  toggleTools: false,
} as const satisfies PresentationKeyboardShortcuts

function SlideControls() {
  const state = usePresentation()
  return (
    <button onClick={() => state.goTo(state.currentIndex + 1)}>
      {state.currentSlide?.title ?? 'Next'}
    </button>
  )
}

export const deck = (
  <Presentation
    aspectRatio="16:9"
    fullPage
    presentationTheme={theme}
    slideDefaults={{
      padding: 80,
      gap: '1em',
      align: 'stretch',
      background: { color: '#ffffff' },
    }}
    typography={{
      fontFamily: 'system-ui',
      fontSize: 44,
      h2: { margin: 0, fontSize: 72 },
      p: { lineHeight: 1.4 },
    }}
    tools={tools}
    keyboardShortcuts={keyboardShortcuts}
  >
    <Slide
      id="demo"
      title="Demo"
      valign="center"
      textAlign="left"
      typography={{ h2: { color: 'navy' }, p: null }}
    >
      <Row valign="center" gap={24}>
        <Box textAlign="left">
          <SlideControls />
        </Box>
        <Spacer grow={2} />
        <Grid columns="minmax(0, 1fr) 120px">
          <Column
            width="auto"
            valign="space-around"
            ref={React.createRef<HTMLDivElement>()}
          >
            <Box padding={24} style={{ '--box-color': '#345678' }}>
              Status
            </Box>
          </Column>
          <Box maxWidth={120}>Week 4</Box>
        </Grid>
      </Row>
      <Tabs defaultValue="images" style={{ margin: 4, '--panel-gap': 8 }}>
        <TabsList
          aria-label="Media"
          style={{ display: 'flex', '--list-gap': '1rem' }}
        >
          <TabsTrigger
            value="images"
            style={{ fontWeight: 600, '--trigger-tone': 'navy' }}
          >
            Images
          </TabsTrigger>
        </TabsList>
        <TabsContent
          value="images"
          style={{ padding: 8, '--content-size': '2rem' }}
        >
          <Carousel variant="classic" autoplay={false}>
            <CarouselItem
              caption="Example"
              style={{ width: '100%', '--item-scale': 1 }}
            >
              Image
            </CarouselItem>
          </Carousel>
        </TabsContent>
      </Tabs>
    </Slide>
  </Presentation>
)

export const invalidDeck = (
  // @ts-expect-error Aspect ratios are restricted to the supported values.
  <Presentation aspectRatio="square">Demo</Presentation>
)
// @ts-expect-error Row distributes vertically only through item alignment.
export const invalidRow = <Row valign="space-between" />
// @ts-expect-error Grid columns accept a count or CSS track string.
export const invalidGrid = <Grid columns={[1, 2]} />
// @ts-expect-error Carousel intervals are numbers.
export const invalidCarousel = <Carousel interval="fast" />
export const invalidItemStyle = (
  // @ts-expect-error CSS custom property values must be strings or numbers.
  <CarouselItem style={{ '--item-scale': true }} />
)
export const invalidTabStyle = (
  // @ts-expect-error Standard CSS properties keep their value types.
  <TabsTrigger value="images" style={{ opacity: false }} />
)
// @ts-expect-error A background can specify only one source.
export const invalidBackground: SlideBackground = {
  color: 'red',
  image: '/demo.png',
}
// @ts-expect-error Theme presets have named keys.
export const invalidTheme = presentationThemes.unknown

export const MarkdownConsumer = () => (
  <Presentation plugins={[Markdown, Math]}>
    <Slide markdown>{'# Markdown'}</Slide>
    <MarkdownSlides source={'# One\n\n---\n\n# Two'} separator="---" />
  </Presentation>
)

const configuredHighlight = createHighlight({ fontSize: '1.2em' })

export const CodeConsumer = () => (
  <Presentation plugins={[configuredHighlight]}>
    <Slide>
      <Code
        language="typescript"
        width="80%"
        height={240}
        padding={24}
        borderRadius={12}
        fontSize={20}
        style={{ width: '75%', '--example': 'value' }}
      >
        {'const x = 1'}
      </Code>
    </Slide>
  </Presentation>
)
