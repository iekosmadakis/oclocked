import { STORAGE_KEYS, LEGACY_STORAGE_KEYS } from '../constants'
import { readStorage, writeStorage, removeStorage } from './storage'

export interface Settings {
  use24h: boolean
  theme: 'light' | 'dark' | 'system'
  workStart: number
  workEnd: number
}

const DEFAULTS: Settings = {
  use24h: true,
  theme: 'system',
  workStart: 9,
  workEnd: 17,
}

let migrated = false

/** Moves settings saved under the legacy key to the current key (one-time; never overwrites). */
function migrateFromLegacy(): void {
  if (migrated) return
  migrated = true
  const legacy = readStorage(LEGACY_STORAGE_KEYS.settings)
  if (legacy === null) return
  if (readStorage(STORAGE_KEYS.settings) === null) writeStorage(STORAGE_KEYS.settings, legacy)
  removeStorage(LEGACY_STORAGE_KEYS.settings)
}

function isHour(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 23
}

/** Keeps each stored value only if valid, so a corrupt entry can't break the theme or the planner. */
function sanitize(value: unknown): Settings {
  const s = (value !== null && typeof value === 'object' ? value : {}) as Record<string, unknown>
  return {
    use24h: typeof s.use24h === 'boolean' ? s.use24h : DEFAULTS.use24h,
    theme: s.theme === 'light' || s.theme === 'dark' || s.theme === 'system' ? s.theme : DEFAULTS.theme,
    workStart: isHour(s.workStart) ? s.workStart : DEFAULTS.workStart,
    workEnd: isHour(s.workEnd) ? s.workEnd : DEFAULTS.workEnd,
  }
}

/** Returns user settings from storage, with defaults for missing or invalid values. */
export function getSettings(): Settings {
  migrateFromLegacy()
  const raw = readStorage(STORAGE_KEYS.settings)
  if (!raw) return { ...DEFAULTS }
  try {
    return sanitize(JSON.parse(raw))
  } catch {
    return { ...DEFAULTS }
  }
}

/** Persists user settings. */
export function saveSettings(settings: Settings): void {
  writeStorage(STORAGE_KEYS.settings, JSON.stringify(settings))
}
