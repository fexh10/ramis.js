import { useContext, useEffect } from 'react'
import type { CSSProperties, ReactElement } from 'react'
import type { PresentationStyle } from '../react/appearance.js'
import {
  AutoHighlightThemeContext,
  PluginInstancesContext,
} from '../react/pluginContext.js'
import type { HighlightInstance } from './types.js'
import { codeStyle } from './style.js'

export interface CodeProps extends Pick<
  CSSProperties,
  'width' | 'height' | 'padding' | 'borderRadius' | 'fontSize'
> {
  children: string
  language?: string
  lineNumbers?: boolean
  highlightLines?: readonly number[]
  className?: string
  style?: PresentationStyle
}

export function Code({
  children,
  language,
  lineNumbers = false,
  highlightLines,
  className,
  width,
  height,
  padding,
  borderRadius,
  fontSize,
  style,
}: CodeProps): ReactElement {
  const instances = useContext(PluginInstancesContext)
  const autoTheme = useContext(AutoHighlightThemeContext)
  const instance = [...(instances?.entries() ?? [])].find(
    ([plugin]) => plugin.id === 'highlight',
  )?.[1] as HighlightInstance | undefined
  useEffect(() => {
    instance?.refresh()
  }, [
    instance,
    children,
    language,
    lineNumbers,
    highlightLines,
    width,
    height,
    padding,
    borderRadius,
    fontSize,
    style,
  ])
  return (
    <pre
      data-ramis-code-theme={
        instance?.theme === 'auto' ? autoTheme : instance?.theme
      }
      className={className}
      style={codeStyle(instance?.fontSize, {
        width,
        height,
        padding,
        borderRadius,
        fontSize,
        ...style,
      })}
    >
      <code
        className={
          [language && `language-${language}`, instance && 'hljs']
            .filter(Boolean)
            .join(' ') || undefined
        }
      >
        {instance
          ? instance.renderCode(children, language, highlightLines, lineNumbers)
          : children}
      </code>
    </pre>
  )
}
