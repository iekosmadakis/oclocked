import { storedValue } from './store.ts'

export type ClockOrder = 'time' | 'name' | 'added'

export type Theme = 'light' | 'dark' | 'system'

export interface Settings {
  use24h: boolean
  theme: Theme
  /** Work hours, as whole hours 0–23; an end before the start runs past midnight. */
  workStart: number
  workEnd: number
  /** Order of My clocks. */
  clockOrder: ClockOrder
}

const DEFAULTS: Settings = { use24h: true, theme: 'system', workStart: 9, workEnd: 17, clockOrder: 'time' }

const isHour = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 23

/** Keeps each stored value only if valid, so a corrupt entry can't break the theme or the planner. */
function parseSettings(raw: string | null): Settings {
  let s: Record<string, unknown> = {}
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : null
    if (parsed !== null && typeof parsed === 'object') s = parsed as Record<string, unknown>
  } catch {
    /* defaults */
  }
  return {
    use24h: typeof s.use24h === 'boolean' ? s.use24h : DEFAULTS.use24h,
    theme: s.theme === 'light' || s.theme === 'dark' || s.theme === 'system' ? s.theme : DEFAULTS.theme,
    workStart: isHour(s.workStart) ? s.workStart : DEFAULTS.workStart,
    workEnd: isHour(s.workEnd) ? s.workEnd : DEFAULTS.workEnd,
    clockOrder: s.clockOrder === 'time' || s.clockOrder === 'name' || s.clockOrder === 'added' ? s.clockOrder : DEFAULTS.clockOrder,
  }
}

/* index.html reads the theme from this key before the app loads, to paint the right colors at once */
export const settingsStore = storedValue('oclocked-settings', parseSettings)

export function updateSettings(changes: Partial<Settings>): void {
  settingsStore.set({ ...settingsStore.get(), ...changes })
}
