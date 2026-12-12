import { abbreviationFor } from '../data/abbreviations.ts'
import type { ZonedTime } from '../types.ts'

export const MINUTE_MS = 60_000
export const HOUR_MS = 60 * MINUTE_MS
export const DAY_MS = 24 * HOUR_MS

const PRESETS = {
  parts: {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23',
    timeZoneName: 'longOffset',
  },
  offset: { timeZoneName: 'longOffset' },
} satisfies Record<string, Intl.DateTimeFormatOptions>

const formatters = new Map<string, Intl.DateTimeFormat>()

/* Building an Intl.DateTimeFormat costs far more than using one, and every card reads its zone on each tick */
function formatter(zone: string, preset: keyof typeof PRESETS): Intl.DateTimeFormat {
  const key = `${preset}|${zone}`
  let f = formatters.get(key)
  if (!f) {
    /* Throws RangeError for an unknown zone, so invalid IDs are never cached */
    f = new Intl.DateTimeFormat('en-US', { ...PRESETS[preset], timeZone: zone })
    formatters.set(key, f)
  }
  return f
}

const validity = new Map<string, boolean>()

/** True if this browser knows the IANA zone. */
export function isValidZone(zone: string): boolean {
  let valid = validity.get(zone)
  if (valid === undefined) {
    try {
      formatter(zone, 'offset')
      valid = true
    } catch {
      valid = false
    }
    validity.set(zone, valid)
  }
  return valid
}

/** The browser's own spelling of a zone ID ("asia/tokyo" -> "Asia/Tokyo"); null for an unknown zone. */
export function resolvedZone(zone: string): string | null {
  try {
    return formatter(zone, 'offset').resolvedOptions().timeZone
  } catch {
    return null
  }
}

/**
 * Years the app travels within. Time zone history before 1900 is mostly guesswork (local mean time),
 * and nobody plans a meeting past 2999.
 */
export const FIRST_YEAR = 1900
export const LAST_YEAR = 2999

/** True if an instant falls within the years the app travels within. */
export function inTravelRange(date: Date): boolean {
  const year = date.getUTCFullYear()
  return year >= FIRST_YEAR && year <= LAST_YEAR
}

/**
 * Minutes east of UTC from a long offset name: "GMT+05:30" -> 330, "GMT" -> 0. Local mean time,
 * which most zones kept until the early 1900s, has seconds ("GMT+00:09:21"): those become fractions.
 */
function parseOffset(name: string): number | null {
  if (name === 'GMT') return 0
  const match = /^GMT([+-])(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?$/.exec(name)
  if (!match) return null
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0) + Number(match[4] ?? 0) / 60
  return (match[1] === '+' ? 1 : -1) * minutes
}

/** Epoch ms of a UTC date and time. Unlike Date.UTC, years 0–99 stay in the first century. */
function utcMs(year: number, month: number, day: number, hour = 0, minute = 0): number {
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  date.setUTCHours(hour, minute, 0, 0)
  return date.getTime()
}

const WEEKDAY_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

/** A zone's wall clock at an instant; null for an unknown zone or an invalid date. */
export function zonedTime(date: Date, zone: string): ZonedTime | null {
  let parts: Intl.DateTimeFormatPart[]
  try {
    parts = formatter(zone, 'parts').formatToParts(date)
  } catch {
    return null
  }
  const t: ZonedTime = { year: 0, month: 0, day: 0, weekday: 0, hour: 0, minute: 0, second: 0, offset: 0 }
  for (const { type, value } of parts) {
    switch (type) {
      case 'year': t.year = Number(value); break
      case 'month': t.month = Number(value); break
      case 'day': t.day = Number(value); break
      case 'weekday': t.weekday = WEEKDAY_INDEX[value] ?? 0; break
      case 'hour': t.hour = Number(value); break
      case 'minute': t.minute = Number(value); break
      case 'second': t.second = Number(value); break
      case 'timeZoneName': {
        const offset = parseOffset(value)
        if (offset === null) return null
        t.offset = offset
        break
      }
    }
  }
  return t
}

/** A zone's UTC offset in minutes at an instant (+330 for India); null for an unknown zone. */
export function offsetMinutes(date: Date, zone: string): number | null {
  try {
    const name = formatter(zone, 'offset').formatToParts(date).find((p) => p.type === 'timeZoneName')?.value
    return name ? parseOffset(name) : null
  } catch {
    return null
  }
}

const pad = (n: number) => String(n).padStart(2, '0')
const MINUS = '−'

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

/** Clock digits and, on a 12-hour clock, the period: { digits: "9:05", period: "AM" }. */
export function clockParts(t: { hour: number; minute: number }, use24h: boolean): { digits: string; period: string } {
  if (use24h) return { digits: `${pad(t.hour)}:${pad(t.minute)}`, period: '' }
  return { digits: `${t.hour % 12 || 12}:${pad(t.minute)}`, period: t.hour < 12 ? 'AM' : 'PM' }
}

/** "09:05" or "9:05 AM". */
export function formatTime(t: { hour: number; minute: number }, use24h: boolean): string {
  const { digits, period } = clockParts(t, use24h)
  return period ? `${digits} ${period}` : digits
}

/** "Fri 12 Dec". */
export function formatDay(t: Pick<ZonedTime, 'weekday' | 'day' | 'month'>): string {
  return `${WEEKDAYS[t.weekday]} ${t.day} ${MONTHS[t.month - 1]}`
}

/** "Friday 12 December". */
export function formatLongDay(t: Pick<ZonedTime, 'weekday' | 'day' | 'month'>): string {
  return `${WEEKDAYS_LONG[t.weekday]} ${t.day} ${MONTHS_LONG[t.month - 1]}`
}

/** "UTC+2", "UTC+5:30", "UTC−3", "UTC+0". */
export function formatOffset(offset: number): string {
  const minutes = Math.round(offset)
  const abs = Math.abs(minutes)
  const hm = abs % 60 ? `${Math.floor(abs / 60)}:${pad(abs % 60)}` : String(abs / 60)
  return `UTC${minutes < 0 ? MINUS : '+'}${hm}`
}

/** A zone's abbreviation and offset: "JST · UTC+9", or just "UTC+5" where there's no common abbreviation. */
export function zoneLabel(zone: string, offset: number): string {
  const abbreviation = abbreviationFor(zone, offset)
  const utc = formatOffset(offset)
  return abbreviation && abbreviation !== 'UTC' ? `${abbreviation} · ${utc}` : utc
}

/** A zone's abbreviation, or its UTC offset where there's none: "JST", "UTC+5". */
export function shortZoneLabel(zone: string, offset: number): string {
  return abbreviationFor(zone, offset) ?? formatOffset(offset)
}

/** "2h", "45m", "5h 30m". */
export function formatDuration(duration: number): string {
  const minutes = Math.round(duration)
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (!h) return `${m}m`
  return m ? `${h}h ${m}m` : `${h}h`
}

/** Offset difference as shown on cards: "+7h", "−3h 30m", "Same time". */
export function formatDiff(difference: number): string {
  const minutes = Math.round(difference)
  if (minutes === 0) return 'Same time'
  return `${minutes > 0 ? '+' : MINUS}${formatDuration(Math.abs(minutes))}`
}

/** Calendar days from one zone's date to another's (+1 when a's date is the day after b's). */
export function dayDiff(a: ZonedTime, b: ZonedTime): number {
  return Math.round((utcMs(a.year, a.month, a.day) - utcMs(b.year, b.month, b.day)) / DAY_MS)
}

/** "Tomorrow", "Yesterday", "In 2 days"; empty for the same day. */
export function relativeDay(days: number): string {
  if (days === 0) return ''
  if (days === 1) return 'Tomorrow'
  if (days === -1) return 'Yesterday'
  return days > 0 ? `In ${days} days` : `${-days} days ago`
}

/** The calendar date n days after a date, as { year, month, day }. */
export function addDays(d: { year: number; month: number; day: number }, n: number): { year: number; month: number; day: number } {
  const shifted = new Date(utcMs(d.year, d.month, d.day + n))
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1, day: shifted.getUTCDate() }
}

export interface WallTime {
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

/** Offsets around a wall time and the instants the zone's clock reads it, earliest first. */
function wallReadings(zone: string, wall: WallTime): { offsets: number[]; local: number; readings: number[] } | null {
  const local = utcMs(wall.year, wall.month, wall.day, wall.hour, wall.minute)
  /* A day either side, the offsets before and after any clock change near this wall time */
  const around = [local - DAY_MS, local, local + DAY_MS].map((ms) => offsetMinutes(new Date(ms), zone))
  if (around.some((offset) => offset === null)) return null
  /* A larger offset reads the same wall time earlier */
  const offsets = [...new Set(around as number[])].sort((a, b) => b - a)
  const readings = offsets.flatMap((offset) => {
    const instant = Math.round(local - offset * MINUTE_MS)
    const actual = offsetMinutes(new Date(instant), zone)
    return actual !== null && Math.abs(actual - offset) < 1e-6 ? [instant] : []
  })
  return { offsets, local, readings }
}

/**
 * Every instant a zone's clock reads a wall time, as epoch ms, earliest first: one, two in the hour
 * repeated when clocks go back, none in the hour they skip going forward. Null for an unknown zone.
 */
export function instantsInZone(zone: string, wall: WallTime): number[] | null {
  return wallReadings(zone, wall)?.readings ?? null
}

/**
 * The instant a zone's clock reads a wall time. A repeated time gets its first reading. A skipped
 * time doesn't exist: by default it is read on the offset from before the change, landing as far
 * after the jump (02:30 becomes 03:30); with gap 'earlier' it lands before the jump instead (02:30
 * becomes 01:30), for stepping back across it.
 */
export function instantInZone(zone: string, wall: WallTime, gap: 'later' | 'earlier' = 'later'): Date | null {
  const found = wallReadings(zone, wall)
  if (!found) return null
  const { offsets, local, readings } = found
  if (readings.length) return new Date(readings[0])
  const offset = gap === 'later' ? offsets[offsets.length - 1] : offsets[0]
  return new Date(Math.round(local - offset * MINUTE_MS))
}

/**
 * Reads a typed time: "9", "930", "9:30", "21.30", "9pm", "9:30 p.m.", "noon", "midnight".
 * Returns a 24-hour hour and minute, or null if it isn't a time.
 */
export function parseTimeInput(text: string): { hour: number; minute: number } | null {
  const s = text.trim().toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ')
  if (s === 'noon') return { hour: 12, minute: 0 }
  if (s === 'midnight') return { hour: 0, minute: 0 }
  const match = /^(\d{1,2})(?::?(\d{2}))? ?(am|pm|a|p)?$/.exec(s.replace(/(\d)h(\d)/, '$1:$2'))
  if (!match) return null
  let hour = Number(match[1])
  const minute = Number(match[2] ?? 0)
  const period = match[3]?.[0]
  if (minute > 59) return null
  if (period) {
    if (hour < 1 || hour > 12) return null
    hour = (hour % 12) + (period === 'p' ? 12 : 0)
  } else if (hour > 23) {
    return null
  }
  return { hour, minute }
}

/* 24 samples about 15 days apart cover a year */
const SAMPLES = 24
const SAMPLE_DAYS = 15.25
/*
 * An offset needs 5+ samples (over two months) to count as standard time. Real standard time lasts
 * 4+ months a year; this skips shorter breaks such as Morocco's 5-6 week switch to UTC+0 for
 * Ramadan, which browsers with older time zone data still have.
 */
const MIN_STANDARD_SAMPLES = 5
const standardOffsets = new Map<string, number | null>()

/** The lowest offset a zone keeps for over two months of the year starting at startDay. */
function lowestLastingOffset(zone: string, startDay: number): number | null {
  const counts = new Map<number, number>()
  for (let i = 0; i < SAMPLES; i++) {
    const off = offsetMinutes(new Date((startDay + i * SAMPLE_DAYS) * DAY_MS), zone)
    if (off === null) return null
    counts.set(off, (counts.get(off) ?? 0) + 1)
  }
  let lowest: number | null = null
  for (const [off, n] of counts) {
    if (n >= MIN_STANDARD_SAMPLES && (lowest === null || off < lowest)) lowest = off
  }
  return lowest
}

/**
 * A zone's standard offset, judged from the year before and the year after the date rather than
 * the calendar year's January and July. Taking the higher of the two keeps a lower offset the zone
 * moves to for good (Morocco's UTC+0 from September 2026) from making the time before the move look
 * like DST. Ireland's summer time counts as DST, as elsewhere.
 */
function standardOffset(date: Date, zone: string): number | null {
  const day = Math.floor(date.getTime() / DAY_MS)
  const key = `${zone}|${day}`
  const cached = standardOffsets.get(key)
  if (cached !== undefined) return cached
  const before = lowestLastingOffset(zone, day - SAMPLES * SAMPLE_DAYS)
  const after = lowestLastingOffset(zone, day)
  const standard = before === null || after === null ? null : Math.max(before, after)
  if (standardOffsets.size > 5000) standardOffsets.clear()
  standardOffsets.set(key, standard)
  return standard
}

/**
 * True while a zone is ahead of its standard offset, i.e. on daylight saving (summer) time. Pass the
 * zone's offset at the date when you have it, to save reading it again.
 */
export function isDst(date: Date, zone: string, offset = offsetMinutes(date, zone)): boolean {
  const standard = standardOffset(date, zone)
  return offset !== null && standard !== null && offset > standard
}

export interface Transition {
  /** First instant on the new offset. */
  at: Date
  from: number
  to: number
}

const transitions = new Map<string, Transition | null>()

/**
 * The zone's next clock change within `days` days, or null. Compares the offsets at both ends, so it
 * finds the change in any window holding one; two changes that cancel out within the window are missed.
 */
export function nextTransition(date: Date, zone: string, days = 14): Transition | null {
  const start = Math.floor(date.getTime() / MINUTE_MS) * MINUTE_MS
  const key = `${zone}|${days}|${Math.floor(start / HOUR_MS)}`
  const cached = transitions.get(key)
  if (cached !== undefined && (cached === null || cached.at.getTime() > start)) return cached

  let result: Transition | null = null
  const from = offsetMinutes(new Date(start), zone)
  const end = start + days * DAY_MS
  const to = offsetMinutes(new Date(end), zone)
  if (from !== null && to !== null && from !== to) {
    /* Binary search, in whole minutes, for the first minute on a different offset */
    let lo = start
    let hi = end
    while (hi - lo > MINUTE_MS) {
      const mid = lo + Math.floor((hi - lo) / 2 / MINUTE_MS) * MINUTE_MS
      if (offsetMinutes(new Date(mid), zone) === from) lo = mid
      else hi = mid
    }
    result = { at: new Date(hi), from, to: offsetMinutes(new Date(hi), zone) ?? to }
  }
  if (transitions.size > 5000) transitions.clear()
  transitions.set(key, result)
  return result
}
