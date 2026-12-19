import type { KeyboardEvent } from 'react'
import { focusedElement, isTextEditor } from '../core/editable'
import type { PresentationState } from './context'
import type { PresentationKeyboardShortcuts } from './presentation/Presentation.js'

const defaults = {
  previous: ['ArrowLeft', 'PageUp'],
  next: ['ArrowRight', 'PageDown'],
  first: ['Home'],
  last: ['End'],
  toggleFullscreen: ['F'],
  toggleNavigation: ['N'],
  toggleTools: ['T'],
  pointer: ['V'],
  laser: ['L'],
  pen: ['P'],
  highlighter: ['H'],
  eraser: ['E'],
  undoAnnotation: ['Ctrl+Z', 'Meta+Z', 'Ctrl+Meta+Z'],
  redoAnnotation: ['Ctrl+Shift+Z', 'Meta+Shift+Z', 'Ctrl+Meta+Shift+Z'],
} as const satisfies Record<
  keyof PresentationKeyboardShortcuts,
  readonly string[]
>

type ShortcutAction = keyof PresentationKeyboardShortcuts
const actions = Object.keys(defaults) as ShortcutAction[]
const modifiers = ['ctrl', 'alt', 'meta', 'shift']
const namedKeys =
  /^(arrow(left|right|up|down)|page(up|down)|home|end|insert|delete|backspace|f([1-9]|1\d|2[0-4]))$/
const reservedKeys = new Set(['f6', 'f11'])
const printableKey = /^[^+\s\p{C}]$/u

function parseBinding(binding: unknown) {
  if (typeof binding !== 'string') return
  const parts = binding.trim().toLowerCase().split('+')
  const key = parts.pop()!.trim()
  if (
    reservedKeys.has(key) ||
    (!printableKey.test(key) && !namedKeys.test(key))
  )
    return
  const pressed = new Set<string>()
  for (const part of parts) {
    const name = part.trim() === 'control' ? 'ctrl' : part.trim()
    if (!modifiers.includes(name) || pressed.has(name)) return
    pressed.add(name)
  }
  return {
    chord: [...modifiers.filter((name) => pressed.has(name)), key].join('+'),
    key,
    modified: pressed.size > 0,
  }
}

function collectShortcuts(options?: PresentationKeyboardShortcuts) {
  const bindings = new Map<string, ShortcutAction>()
  const hints: Partial<Record<ShortcutAction, string>> = {}

  function add(action: ShortcutAction, binding: unknown, isDefault: boolean) {
    const parsed = parseBinding(binding)
    if (!parsed || bindings.has(parsed.chord)) return
    bindings.set(parsed.chord, action)
    // The original unmodified bindings also worked with Shift held.
    if (isDefault && !parsed.modified)
      bindings.set('shift+' + parsed.key, action)
    if (typeof binding === 'string') hints[action] ??= binding.trim()
  }

  for (const action of actions) {
    if (options?.[action] === undefined)
      for (const binding of defaults[action]) add(action, binding, true)
  }
  for (const action of actions) {
    const binding = options?.[action]
    if (Array.isArray(binding)) {
      for (const alternative of binding) add(action, alternative, false)
    } else if (typeof binding === 'string') {
      add(action, binding, false)
    }
  }
  return { bindings, hints }
}

const defaultShortcuts = collectShortcuts()
const disabledShortcuts: typeof defaultShortcuts = {
  bindings: new Map(),
  hints: {},
}

export function resolveKeyboardShortcuts(
  options?: PresentationKeyboardShortcuts | false,
) {
  if (options === false) return disabledShortcuts
  return options ? collectShortcuts(options) : defaultShortcuts
}

export type ShortcutHints = typeof defaultShortcuts.hints

export function shortcutTooltip(
  label: string,
  hints: ShortcutHints,
  action: ShortcutAction,
) {
  const key = hints[action]
  if (!key) return label
  const display = key === 'ArrowLeft' ? '←' : key === 'ArrowRight' ? '→' : key
  return label + ' (' + display + ')'
}

export function handleKey(
  event: KeyboardEvent<HTMLElement>,
  state: PresentationState,
  bindings: typeof defaultShortcuts.bindings,
  controls: {
    toggleTools: () => void
    toggleNavigation?: () => void
    panel?: { selectTool?: (tool: 'pointer' | 'laser') => void }
  },
) {
  const { currentTarget, key, ctrlKey, metaKey, altKey, shiftKey } = event
  if (
    event.defaultPrevented ||
    event.nativeEvent.isComposing ||
    event.getModifierState('AltGraph')
  )
    return
  const chord =
    (ctrlKey ? 'ctrl+' : '') +
    (altKey ? 'alt+' : '') +
    (metaKey ? 'meta+' : '') +
    (shiftKey ? 'shift+' : '') +
    key.toLowerCase()
  const action = bindings.get(chord)
  if (!action) return

  const target = event.target instanceof Element ? event.target : null
  const document = currentTarget.ownerDocument
  const fullscreenElement = document.fullscreenElement
  if (
    (fullscreenElement &&
      !fullscreenElement.contains(target ?? currentTarget)) ||
    (target && target.closest('.ramis-root') !== currentTarget) ||
    target?.closest('.ramis-overlay[hidden]') ||
    target?.closest('select') ||
    event.nativeEvent.composedPath().some(isTextEditor) ||
    (document.activeElement?.closest('.ramis-root') === currentTarget &&
      isTextEditor(focusedElement(document)))
  )
    return

  const { panel, toggleNavigation, toggleTools } = controls

  const navigation =
    action === 'previous' ||
    action === 'next' ||
    action === 'first' ||
    action === 'last'
  const tabList = target?.closest('[role="tablist"]')
  const presentationTabArrow =
    navigation &&
    tabList?.hasAttribute('data-ramis-tabs-list') &&
    (key === 'ArrowLeft' || key === 'ArrowRight')
  if (
    (navigation || !printableKey.test(key)) &&
    ((tabList && !presentationTabArrow) ||
      target?.closest(
        '[role="menu"],[role="slider"],[role="spinbutton"],[role="combobox"],[role="listbox"],[role="grid"],[role="tree"]',
      ))
  )
    return

  if (action === 'toggleFullscreen') {
    if (
      event.repeat ||
      (fullscreenElement
        ? fullscreenElement !== currentTarget
        : currentTarget.ownerDocument.fullscreenEnabled === false ||
          !currentTarget.requestFullscreen)
    )
      return
    void state.toggleFullscreen()
  } else if (panel) {
    if (!panel.selectTool || (action !== 'pointer' && action !== 'laser'))
      return
    panel.selectTool(action)
  } else if (action === 'toggleNavigation') {
    if (!toggleNavigation || event.repeat) return
    toggleNavigation()
  } else if (navigation) {
    if (!state.isReady) return
    switch (action) {
      case 'previous':
        if (!state.canPrevious) return
        state.previous()
        break
      case 'next':
        if (!state.canNext) return
        state.next()
        break
      case 'first':
        if (state.currentIndex === 0) return
        state.goTo(0)
        break
      case 'last':
        if (state.currentIndex >= state.totalSlides - 1) return
        state.goTo(state.totalSlides - 1)
        break
    }
  } else {
    if (!state.toolsAvailable) return
    const interactive = target?.closest(
      'button,a[href],summary,[tabindex],[role="button"],[role="tab"],[role="slider"],[role="menuitem"]',
    )
    if (
      interactive &&
      !interactive.matches('.ramis-carousel,[data-ramis-carousel-control]') &&
      interactive.closest('.ramis-viewport')?.closest('.ramis-root') ===
        currentTarget
    )
      return
    switch (action) {
      case 'toggleTools':
        if (event.repeat) return
        toggleTools()
        break
      case 'undoAnnotation':
        if (!state.undoAnnotation()) return
        break
      case 'redoAnnotation':
        if (!state.redoAnnotation()) return
        break
      default:
        state.selectTool(action)
    }
  }
  event.preventDefault()
}
