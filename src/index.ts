import { version as packageVersion } from '../package.json'
import './styles/index.css'

export const version: string = packageVersion

export { Presentation } from './react/presentation/Presentation.js'
export type {
  PresentationKeyboardShortcuts,
  PresentationProps,
} from './react/presentation/Presentation.js'
export type {
  EraserOptions,
  HighlighterOptions,
  LaserPointerOptions,
  PenOptions,
  PresentationTool,
  PresentationToolsOptions,
} from './tools/config.js'
export { Slide } from './react/Slide.js'
export type { SlideProps } from './react/Slide.js'
export type {
  PresentationTypography,
  SlideDefaults,
  TypographyElementStyle,
  TypographyStyle,
} from './react/slideStyling.js'
export { Box, Row, Column, Grid, Spacer } from './react/Layout.js'
export type {
  LayoutProps,
  BoxProps,
  RowProps,
  ColumnProps,
  GridProps,
  SpacerProps,
} from './react/Layout.js'
export { SlideGroup, type SlideGroupProps } from './react/SlideGroup.js'
export { Highlight, type HighlightProps } from './react/Highlight.js'
export type {
  PresentationStyle,
  PresentationTheme,
} from './react/appearance.js'
export { presentationThemes } from './react/presentationThemes.js'
export type { ParallaxBackground, SlideBackground } from './core/background.js'
export {
  Fragment,
  type FragmentProps,
  type FragmentEffect,
} from './react/Fragment.js'
export { usePresentation } from './react/context.js'
export type { PresentationState } from './react/context.js'
export type {
  AspectRatio,
  SlideMetadata,
  SlideNumber,
  Transition,
  TransitionSpeed,
} from './core/presentation.js'
export { DetailPanel, type DetailPanelProps } from './react/DetailPanel.js'
export { InfoTrigger, type InfoTriggerProps } from './react/InfoTrigger.js'
export { Carousel, type CarouselProps } from './react/carousel/Carousel.js'
export {
  CarouselItem,
  type CarouselItemProps,
} from './react/carousel/CarouselItem.js'
export {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  type TabsProps,
  type TabsListProps,
  type TabsTriggerProps,
  type TabsContentProps,
} from './react/tabs/Tabs.js'
