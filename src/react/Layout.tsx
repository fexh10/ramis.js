import { forwardRef } from 'react'
import type { CSSProperties, ForwardedRef, HTMLAttributes } from 'react'
import type { PresentationStyle } from './appearance.js'
import type { SlideDefaults } from './slideStyling.js'

type VerticalItemAlignment = 'top' | 'center' | 'bottom' | 'stretch'

export interface LayoutProps
  extends
    Omit<HTMLAttributes<HTMLDivElement>, 'style'>,
    Pick<
      CSSProperties,
      | 'width'
      | 'height'
      | 'minWidth'
      | 'minHeight'
      | 'maxWidth'
      | 'maxHeight'
      | 'padding'
      | 'margin'
      | 'gap'
      | 'textAlign'
      | 'background'
    > {
  align?: SlideDefaults['align']
  valign?: SlideDefaults['valign'] | 'stretch'
  grow?: number
  shrink?: number
  style?: PresentationStyle
}

export type BoxProps = LayoutProps
export type ColumnProps = LayoutProps
export type RowProps = Omit<LayoutProps, 'valign'> & {
  valign?: VerticalItemAlignment
}
export interface GridProps extends LayoutProps {
  columns?: number | string
}
export interface SpacerProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'children' | 'style'
> {
  size?: number | string
  grow?: number
  style?: PresentationStyle
}

const verticalPosition = {
  top: 'start',
  center: 'center',
  bottom: 'end',
  stretch: 'stretch',
  'space-between': 'space-between',
  'space-around': 'space-around',
  'space-evenly': 'space-evenly',
} as const

function renderContainer(
  layout: 'box' | 'row' | 'column' | 'grid',
  {
    width,
    height,
    minWidth,
    minHeight,
    maxWidth,
    maxHeight,
    padding,
    margin,
    gap,
    align,
    valign,
    textAlign,
    grow,
    shrink,
    background,
    style,
    ...attributes
  }: LayoutProps,
  ref: ForwardedRef<HTMLDivElement>,
  gridTemplateColumns?: string,
) {
  if (
    layout === 'box' &&
    (gap !== undefined || align !== undefined || valign !== undefined)
  )
    layout = 'column'

  const vertical = valign && verticalPosition[valign]
  const distributeTracks = layout === 'grid' && valign?.startsWith('space-')
  const stretchChildren =
    (layout === 'row' && align === 'stretch') ||
    (layout === 'column' && valign === 'stretch')

  return (
    <div
      {...attributes}
      ref={ref}
      data-ramis-container={layout}
      data-ramis-column-align={layout === 'column' ? align : undefined}
      data-ramis-stretch={stretchChildren || undefined}
      style={{
        width,
        height,
        minWidth,
        minHeight,
        maxWidth,
        maxHeight,
        padding,
        margin,
        gap,
        textAlign,
        flexGrow: grow,
        flexShrink: shrink,
        background,
        alignItems:
          layout === 'row' || (layout === 'grid' && !distributeTracks)
            ? vertical
            : undefined,
        justifyContent:
          layout === 'column' ? vertical : layout === 'row' ? align : undefined,
        justifyItems: layout === 'grid' ? align : undefined,
        alignContent: distributeTracks ? vertical : undefined,
        gridTemplateColumns,
        ...style,
      }}
    />
  )
}

export const Box = forwardRef<HTMLDivElement, BoxProps>(
  function Box(props, ref) {
    return renderContainer('box', props, ref)
  },
)

export const Row = forwardRef<HTMLDivElement, RowProps>(
  function Row(props, ref) {
    return renderContainer('row', props, ref)
  },
)

export const Column = forwardRef<HTMLDivElement, ColumnProps>(
  function Column(props, ref) {
    return renderContainer('column', props, ref)
  },
)

export const Grid = forwardRef<HTMLDivElement, GridProps>(function Grid(
  { columns, ...props },
  ref,
) {
  const tracks =
    typeof columns === 'number'
      ? `repeat(${Number.isSafeInteger(columns) && columns > 0 ? columns : 1}, minmax(0, 1fr))`
      : columns
  return renderContainer('grid', props, ref, tracks)
})

export const Spacer = forwardRef<HTMLDivElement, SpacerProps>(function Spacer(
  { size, grow = 1, style, ...attributes },
  ref,
) {
  return (
    <div
      aria-hidden="true"
      {...attributes}
      ref={ref}
      data-ramis-spacer=""
      style={{
        flexBasis: size ?? 0,
        flexGrow: size === undefined ? grow : 0,
        flexShrink: 0,
        ...style,
      }}
    />
  )
})
