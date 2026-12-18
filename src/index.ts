import { version as packageVersion } from '../package.json'
import './styles/index.css'

export const version: string = packageVersion

export { Presentation } from './react/Presentation'
export type { PresentationProps } from './react/Presentation'
export type {
  EraserOptions,
  HighlighterOptions,
  LaserPointerOptions,
  PenOptions,
  PresentationToolsOptions,
} from './tools/config'
export { Slide } from './react/Slide'
export type { SlideProps } from './react/Slide'
export { SlideGroup, type SlideGroupProps } from './react/SlideGroup'
export { Highlight, type HighlightProps } from './react/Highlight'
export type { PresentationStyle, PresentationTheme } from './react/appearance'
export { presentationThemes } from './react/presentationThemes'
export type { ParallaxBackground, SlideBackground } from './core/background'
export {
  Fragment,
  type FragmentProps,
  type FragmentEffect,
} from './react/Fragment'
export { usePresentation } from './react/context'
export type { PresentationState } from './react/context'
export type {
  AspectRatio,
  SlideMetadata,
  SlideNumber,
  Transition,
  TransitionSpeed,
} from './core/presentation'
export { DetailPanel, type DetailPanelProps } from './react/DetailPanel'
export { InfoTrigger, type InfoTriggerProps } from './react/InfoTrigger'
export { Carousel, type CarouselProps } from './react/carousel/Carousel'
export {
  CarouselItem,
  type CarouselItemProps,
} from './react/carousel/CarouselItem'
export {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  type TabsProps,
  type TabsListProps,
  type TabsTriggerProps,
  type TabsContentProps,
} from './react/tabs/Tabs'
