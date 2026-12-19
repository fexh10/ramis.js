import { createContext, useContext, useMemo, useState } from 'react'
import type { RefObject } from 'react'
import { AnnotationHistory } from '../../tools/history'
import { resolveToolOptions } from '../../tools/config'
import type {
  PresentationTool,
  PresentationToolsOptions,
} from '../../tools/config'

export function usePresentationTools(
  slideCanvas: RefObject<HTMLDivElement | null>,
  options?: PresentationToolsOptions,
) {
  const [defaults] = useState(() => resolveToolOptions(options))
  const [activeTool, setActiveTool] = useState<PresentationTool>('pointer')
  const [laser, setLaser] = useState(defaults.laser)
  const [pen, setPen] = useState(defaults.pen)
  const [highlighter, setHighlighter] = useState(defaults.highlighter)
  const [eraserSize, setEraserSize] = useState(defaults.eraserSize)
  const [normalExpanded, setNormalExpanded] = useState(false)
  const [history] = useState(() => new AnnotationHistory())

  const enabled = options?.enabled ?? true
  return useMemo(
    () => ({
      enabled,
      slideCanvas,
      activeTool,
      setActiveTool,
      laser,
      setLaser,
      pen,
      setPen,
      highlighter,
      setHighlighter,
      eraserSize,
      setEraserSize,
      normalExpanded,
      setNormalExpanded,
      history,
    }),
    [
      enabled,
      slideCanvas,
      activeTool,
      laser,
      pen,
      highlighter,
      eraserSize,
      normalExpanded,
      history,
    ],
  )
}

export const ToolsContext = createContext<ReturnType<
  typeof usePresentationTools
> | null>(null)

export function useTools() {
  const value = useContext(ToolsContext)
  if (!value) throw new Error('Presentation tools require a <Presentation>.')
  return value
}
