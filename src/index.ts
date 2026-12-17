import { version as packageVersion } from '../package.json'
import './styles/index.css'

export const version: string = packageVersion

export { Presentation } from './react/Presentation'
export type { PresentationProps } from './react/Presentation'
export { Slide } from './react/Slide'
export type { SlideProps } from './react/Slide'
export { usePresentation } from './react/context'
export type { PresentationState } from './react/context'
export type {
  AspectRatio,
  SlideMetadata,
  Transition,
} from './core/presentation'
