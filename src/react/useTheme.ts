import { useState, useSyncExternalStore } from 'react'

export type ThemePreference = 'light' | 'dark' | 'system'

const storageKey = 'ramis-theme'
const preferenceEvent = 'ramis-theme-change'
const systemQuery = '(prefers-color-scheme: dark)'

function readPreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(storageKey)
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    // Storage can be blocked even when localStorage is defined.
  }
  return 'system'
}

function subscribeToPreference(update: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) update()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener(preferenceEvent, update)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(preferenceEvent, update)
  }
}

function subscribeToSystemTheme(update: () => void) {
  const media = window.matchMedia?.(systemQuery)
  media?.addEventListener('change', update)
  return () => media?.removeEventListener('change', update)
}

const noSubscription = () => () => {}
const defaultPreference = () => 'system' as const
const light = () => 'light' as const
const readSystemTheme = () =>
  window.matchMedia?.(systemQuery).matches ? 'dark' : 'light'

export function useTheme() {
  const stored = useSyncExternalStore(
    subscribeToPreference,
    readPreference,
    defaultPreference,
  )
  const [temporary, setTemporary] = useState<ThemePreference>()
  const preference = temporary ?? stored
  const followsSystem = preference === 'system'
  const systemTheme = useSyncExternalStore(
    followsSystem ? subscribeToSystemTheme : noSubscription,
    followsSystem ? readSystemTheme : light,
    light,
  )

  function select(next: ThemePreference) {
    try {
      window.localStorage.setItem(storageKey, next)
    } catch {
      setTemporary(next)
      return
    }
    setTemporary(readPreference() === next ? undefined : next)
    window.dispatchEvent(new Event(preferenceEvent))
  }

  return {
    preference,
    resolved: followsSystem ? systemTheme : preference,
    select,
  }
}
