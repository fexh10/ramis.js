import { useIsomorphicLayoutEffect } from '../useIsomorphicLayoutEffect.js'
import { createContext, useContext, useId, useRef, useState } from 'react'
import type {
  ReactElement,
  Dispatch,
  KeyboardEvent,
  ReactNode,
  SetStateAction,
} from 'react'
import type { PresentationStyle } from '../appearance.js'
import { PresentationReadyContext } from '../slideActivity.js'
import { TabsVisibilityContext } from './visibility'

interface PartProps {
  children?: ReactNode
  className?: string
  style?: PresentationStyle
}

export interface TabsProps extends PartProps {
  defaultValue?: string
  value?: string
  onValueChange?: (value: string) => void
  variant?: 'underline' | 'pills' | 'bordered'
}

export interface TabsListProps extends PartProps {
  'aria-label'?: string
  'aria-labelledby'?: string
}

export interface TabsTriggerProps extends PartProps {
  value: string
  disabled?: boolean
  'aria-label'?: string
}

export interface TabsContentProps extends PartProps {
  value: string
}

interface TabsState {
  id: string
  selected: string | undefined
  variant: NonNullable<TabsProps['variant']>
  inPresentation: boolean
  setAvailable: Dispatch<SetStateAction<string[]>>
  select(value: string): void
}

const TabsContext = createContext<TabsState | null>(null)

function useTabs() {
  const tabs = useContext(TabsContext)
  if (!tabs) throw new Error('Tabs parts must be used inside <Tabs>.')
  return tabs
}

function tabId(id: string, part: 'trigger' | 'panel', value: string) {
  const escaped = value.replace(
    /[^\w-]/gu,
    (char) => `.${char.codePointAt(0)!.toString(16)}.`,
  )
  return `${id}-${part}-${escaped}`
}

function enabledTriggers(list: HTMLDivElement) {
  return Array.from(
    list.querySelectorAll<HTMLButtonElement>('.ramis-tabs-trigger:enabled'),
  ).filter((button) => button.closest('.ramis-tabs-list') === list)
}

export function Tabs({
  children,
  className,
  style,
  defaultValue,
  value,
  onValueChange,
  variant = 'underline',
}: TabsProps): ReactElement {
  const id = useId()
  const inPresentation = useContext(PresentationReadyContext) !== null
  const [uncontrolled, setUncontrolled] = useState(defaultValue)
  const [available, setAvailable] = useState<string[]>([])
  const requested = value ?? uncontrolled
  const selected =
    requested !== undefined && available.includes(requested)
      ? requested
      : available[0]

  function select(next: string) {
    if (next === selected || !available.includes(next)) return
    if (value === undefined) setUncontrolled(next)
    onValueChange?.(next)
  }

  return (
    <TabsContext.Provider
      value={{ id, selected, variant, inPresentation, setAvailable, select }}
    >
      <div
        className={['ramis-tabs', className].filter(Boolean).join(' ')}
        data-variant={variant}
        style={style}
      >
        {children}
      </div>
    </TabsContext.Provider>
  )
}

export function TabsList({
  children,
  className,
  style,
  'aria-label': label,
  'aria-labelledby': labelledBy,
}: TabsListProps): ReactElement {
  const { inPresentation, setAvailable, variant } = useTabs()
  const ref = useRef<HTMLDivElement>(null)

  useIsomorphicLayoutEffect(() => {
    const list = ref.current!
    function updateAvailable() {
      const values = enabledTriggers(list).map((button) => button.value)
      setAvailable((previous) =>
        previous.length === values.length &&
        previous.every((value, index) => value === values[index])
          ? previous
          : values,
      )
    }
    updateAvailable()
    // Wrapped triggers can change independently of this list.
    const observer = new MutationObserver(updateAvailable)
    observer.observe(list, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'value'],
    })
    return () => {
      observer.disconnect()
      setAvailable([])
    }
  }, [setAvailable])

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (
      inPresentation ||
      event.defaultPrevented ||
      event.nativeEvent.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      !(event.target instanceof HTMLButtonElement)
    )
      return
    const { currentTarget, key } = event
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return
    const triggers = enabledTriggers(currentTarget)
    const index = triggers.indexOf(event.target)
    if (index < 0) return
    const rtl = getComputedStyle(currentTarget).direction === 'rtl'
    const step = (key === 'ArrowRight') !== rtl ? 1 : -1
    const next =
      key === 'Home'
        ? 0
        : key === 'End'
          ? triggers.length - 1
          : (index + step + triggers.length) % triggers.length
    event.preventDefault()
    // Let native focus scroll the horizontal list when the next tab is clipped.
    triggers[next].focus()
    triggers[next].click()
  }

  return (
    <div
      ref={ref}
      role="tablist"
      aria-label={label}
      aria-labelledby={labelledBy}
      data-ramis-tabs-list
      data-variant={variant}
      className={['ramis-tabs-list', className].filter(Boolean).join(' ')}
      style={style}
      onKeyDown={handleKey}
    >
      {children}
    </div>
  )
}

export function TabsTrigger({
  children,
  className,
  style,
  value,
  disabled,
  'aria-label': label,
}: TabsTriggerProps): ReactElement {
  const tabs = useTabs()
  const selected = !disabled && tabs.selected === value
  return (
    <button
      type="button"
      role="tab"
      id={tabId(tabs.id, 'trigger', value)}
      value={value}
      disabled={disabled}
      aria-label={label}
      aria-selected={selected}
      aria-controls={tabId(tabs.id, 'panel', value)}
      tabIndex={!disabled && (tabs.inPresentation || selected) ? 0 : -1}
      className={['ramis-tabs-trigger', className].filter(Boolean).join(' ')}
      style={style}
      onClick={(event) => {
        if (document.activeElement !== event.currentTarget)
          event.currentTarget.focus({ preventScroll: true })
        tabs.select(value)
      }}
    >
      {children}
    </button>
  )
}

export function TabsContent({
  children,
  className,
  style,
  value,
}: TabsContentProps): ReactElement {
  const { id, selected, variant } = useTabs()
  const parentVisible = useContext(TabsVisibilityContext)
  const active = selected === value
  return (
    <div
      ref={(node) => {
        node?.toggleAttribute('inert', !active)
      }}
      role="tabpanel"
      id={tabId(id, 'panel', value)}
      aria-labelledby={tabId(id, 'trigger', value)}
      hidden={!active}
      aria-hidden={!active || undefined}
      tabIndex={active ? 0 : -1}
      data-variant={variant}
      className={['ramis-tabs-content', className].filter(Boolean).join(' ')}
      style={style}
    >
      <TabsVisibilityContext.Provider value={parentVisible && active}>
        {children}
      </TabsVisibilityContext.Provider>
    </div>
  )
}
