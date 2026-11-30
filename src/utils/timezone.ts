import { ALL_TIMEZONES } from '../data/popularTimezones'
import type { TimezoneSearchEntry } from '../types/timezone'

export type SortOption = 'default' | 'alphabetical'

/** Common timezone abbreviations mapped to IANA IDs. */
export const TZ_ABBREVIATIONS: Record<string, string> = {
  UTC: 'UTC',
  GMT: 'Europe/London',
  EST: 'America/New_York',
  CST: 'America/Chicago',
  MST: 'America/Denver',
  PST: 'America/Los_Angeles',
  CET: 'Europe/Paris',
  EET: 'Europe/Athens',
  IST: 'Asia/Kolkata',
  JST: 'Asia/Tokyo',
  KST: 'Asia/Seoul',
  CST_CN: 'Asia/Shanghai',
  AEST: 'Australia/Sydney',
  NZST: 'Pacific/Auckland',
  BRT: 'America/Sao_Paulo',
  SGT: 'Asia/Singapore',
  HKT: 'Asia/Hong_Kong',
  GST: 'Asia/Dubai',
}

/** Summer-time names for the abbreviations above whose zones observe DST. */
const DAYLIGHT_ABBREVIATIONS: Record<string, string> = {
  GMT: 'BST',
  EST: 'EDT',
  CST: 'CDT',
  MST: 'MDT',
  PST: 'PDT',
  CET: 'CEST',
  EET: 'EEST',
  AEST: 'AEDT',
  NZST: 'NZDT',
}

/** Display label for a TZ_ABBREVIATIONS key at a date: "EST" in winter, "EDT" in summer, "CST (CN)" for CST_CN. */
export function abbreviationLabel(abbr: string, date: Date): string {
  if (abbr === 'CST_CN') return 'CST (CN)'
  const daylight = DAYLIGHT_ABBREVIATIONS[abbr]
  return daylight && isDst(date, TZ_ABBREVIATIONS[abbr]) ? daylight : abbr
}

const formatters = new Map<string, Intl.DateTimeFormat>()

/* Creating an Intl.DateTimeFormat costs far more than using one, and every card formats several times a second */
function getFormatter(timezoneId: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${timezoneId}|${JSON.stringify(options)}`
  let formatter = formatters.get(key)
  if (!formatter) {
    /* Throws RangeError for an unknown zone, so invalid IDs are never cached */
    formatter = new Intl.DateTimeFormat('en-US', { ...options, timeZone: timezoneId })
    formatters.set(key, formatter)
  }
  return formatter
}

function formatInZone(
  date: Date,
  timezoneId: string,
  options: Intl.DateTimeFormatOptions
): string {
  return getFormatter(timezoneId, options).format(date)
}

function formatPartsInZone(
  date: Date,
  timezoneId: string,
  options: Intl.DateTimeFormatOptions
): Intl.DateTimeFormatPart[] {
  return getFormatter(timezoneId, options).formatToParts(date)
}

const validity = new Map<string, boolean>()

export function isValidTimezone(timezoneId: string): boolean {
  let valid = validity.get(timezoneId)
  if (valid === undefined) {
    try {
      getFormatter(timezoneId, {})
      valid = true
    } catch {
      valid = false
    }
    validity.set(timezoneId, valid)
  }
  return valid
}

export function getTimeInTimezone(
  date: Date,
  timezoneId: string,
  use24h: boolean
): string {
  try {
    return formatInZone(date, timezoneId, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: !use24h,
    })
  } catch {
    return '--:--'
  }
}

export function getDateInTimezone(date: Date, timezoneId: string): string {
  try {
    return formatInZone(date, timezoneId, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
  } catch {
    return '--'
  }
}

/** Returns the UTC offset in minutes for a timezone (e.g. +330 for IST). */
export function getOffsetMinutes(date: Date, timezoneId: string): number | null {
  try {
    const parts = formatPartsInZone(date, timezoneId, {
      timeZoneName: 'longOffset',
    })
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value
    if (!tzPart || !tzPart.startsWith('GMT')) return null
    if (tzPart === 'GMT') return 0
    const match = tzPart.match(/GMT([+-])(\d{1,2}):?(\d{2})?/)
    if (!match) return null
    const sign = match[1] === '+' ? 1 : -1
    const hours = parseInt(match[2], 10)
    const mins = match[3] ? parseInt(match[3], 10) : 0
    return sign * (hours * 60 + mins)
  } catch {
    return null
  }
}

export function getUtcOffset(date: Date, timezoneId: string): string {
  const mins = getOffsetMinutes(date, timezoneId)
  if (mins === null) return 'UTC'
  const sign = mins >= 0 ? '+' : '-'
  const abs = Math.abs(mins)
  const h = Math.floor(abs / 60)
  const m = abs % 60
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `UTC${sign}${pad(h)}:${pad(m)}`
}

/** Returns the offset difference in hours between two timezones (target - user). */
export function getTimeDiffHours(
  date: Date,
  targetTz: string,
  userTz: string
): number | null {
  const targetOff = getOffsetMinutes(date, targetTz)
  const userOff = getOffsetMinutes(date, userTz)
  if (targetOff === null || userOff === null) return null
  return (targetOff - userOff) / 60
}

/** Formats an hour difference: 2 -> "+2h", -3.5 -> "-3.5h", 5.75 -> "+5.75h", 0 -> "same". */
export function formatHourDiff(hours: number): string {
  if (hours === 0) return 'same'
  /* Two decimals keep :45 offsets exact (5.75, not 5.8) */
  return `${hours > 0 ? '+' : ''}${Number(hours.toFixed(2))}h`
}

export function isDaytime(date: Date, timezoneId: string): boolean {
  try {
    /* h23 so the hour part is 0-23; en-US defaults to a 12h clock ("11" for 11 PM) */
    const parts = formatPartsInZone(date, timezoneId, { hour: 'numeric', hourCycle: 'h23' })
    const hour = parseInt(parts.find((p) => p.type === 'hour')?.value ?? '12', 10)
    return hour >= 6 && hour < 18
  } catch {
    return true
  }
}

const DAY_MS = 24 * 60 * 60 * 1000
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
function getLowestLastingOffset(timezoneId: string, startDay: number): number | null {
  const counts = new Map<number, number>()
  for (let i = 0; i < SAMPLES; i++) {
    const off = getOffsetMinutes(new Date((startDay + i * SAMPLE_DAYS) * DAY_MS), timezoneId)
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
function getStandardOffset(date: Date, timezoneId: string): number | null {
  const day = Math.floor(date.getTime() / DAY_MS)
  const key = `${timezoneId}|${day}`
  const cached = standardOffsets.get(key)
  if (cached !== undefined) return cached
  const before = getLowestLastingOffset(timezoneId, day - SAMPLES * SAMPLE_DAYS)
  const after = getLowestLastingOffset(timezoneId, day)
  const standard = before === null || after === null ? null : Math.max(before, after)
  if (standardOffsets.size > 5000) standardOffsets.clear()
  standardOffsets.set(key, standard)
  return standard
}

/** True while a zone is ahead of its standard offset, i.e. on daylight saving (summer) time. */
export function isDst(date: Date, timezoneId: string): boolean {
  const now = getOffsetMinutes(date, timezoneId)
  const standard = getStandardOffset(date, timezoneId)
  return now !== null && standard !== null && now > standard
}

/** Converts an hour:minute from one timezone to another via offset arithmetic. */
export function convertTime(
  hour: number,
  minute: number,
  fromTz: string,
  toTz: string,
  use24h: boolean
): string {
  try {
    const ref = new Date()
    const fromOff = getOffsetMinutes(ref, fromTz)
    const toOff = getOffsetMinutes(ref, toTz)
    if (fromOff === null || toOff === null) return '--:--'

    let totalMin = hour * 60 + minute + (toOff - fromOff)
    totalMin = ((totalMin % 1440) + 1440) % 1440
    const h = Math.floor(totalMin / 60)
    const m = totalMin % 60

    if (use24h) {
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`
    }
    const period = h >= 12 ? 'PM' : 'AM'
    const h12 = h % 12 || 12
    return `${h12.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${period}`
  } catch {
    return '--:--'
  }
}

/** Parses "h:mm AM/PM" (case-insensitive) to a 24h hour/minute; null if malformed or out of range. */
export function parseTime12h(value: string): { hour: number; minute: number } | null {
  const match = value.trim().match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i)
  if (!match) return null
  const h = parseInt(match[1], 10)
  const minute = parseInt(match[2], 10)
  if (h < 1 || h > 12 || minute > 59) return null
  const pm = match[3].toLowerCase() === 'pm'
  return { hour: (h % 12) + (pm ? 12 : 0), minute }
}

/** Parses "HH:mm" (the value of an <input type="time">); null if malformed or out of range. */
export function parseTime24h(value: string): { hour: number; minute: number } | null {
  const match = value.trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return null
  const hour = parseInt(match[1], 10)
  const minute = parseInt(match[2], 10)
  return hour > 23 || minute > 59 ? null : { hour, minute }
}

/** Returns the short timezone abbreviation (e.g. "EST", "CET") for a timezone at a given date. */
export function getTimezoneAbbr(date: Date, timezoneId: string): string {
  try {
    const parts = formatPartsInZone(date, timezoneId, { timeZoneName: 'short' })
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? timezoneId
  } catch {
    return timezoneId
  }
}

/**
 * Pre-rename IANA IDs that Chromium (via CLDR) still reports from Intl.supportedValuesOf,
 * mapped to their current names so search results match the app's data and saved IDs.
 */
const LEGACY_TIMEZONE_IDS = new Map<string, string>([
  ['Africa/Asmera', 'Africa/Asmara'],
  ['America/Buenos_Aires', 'America/Argentina/Buenos_Aires'],
  ['America/Catamarca', 'America/Argentina/Catamarca'],
  ['America/Coral_Harbour', 'America/Atikokan'],
  ['America/Cordoba', 'America/Argentina/Cordoba'],
  ['America/Godthab', 'America/Nuuk'],
  ['America/Indianapolis', 'America/Indiana/Indianapolis'],
  ['America/Jujuy', 'America/Argentina/Jujuy'],
  ['America/Louisville', 'America/Kentucky/Louisville'],
  ['America/Mendoza', 'America/Argentina/Mendoza'],
  ['Asia/Calcutta', 'Asia/Kolkata'],
  ['Asia/Katmandu', 'Asia/Kathmandu'],
  ['Asia/Rangoon', 'Asia/Yangon'],
  ['Asia/Saigon', 'Asia/Ho_Chi_Minh'],
  ['Atlantic/Faeroe', 'Atlantic/Faroe'],
  ['Europe/Kiev', 'Europe/Kyiv'],
  ['Pacific/Enderbury', 'Pacific/Kanton'],
  ['Pacific/Ponape', 'Pacific/Pohnpei'],
  ['Pacific/Truk', 'Pacific/Chuuk'],
])

/** Returns the current IANA name for a timezone ID (e.g. "Asia/Calcutta" -> "Asia/Kolkata"). */
export function canonicalTimezoneId(id: string): string {
  return LEGACY_TIMEZONE_IDS.get(id) ?? id
}

/** City named in an IANA ID: "America/Port_of_Spain" -> "Port of Spain". */
export function cityFromId(id: string): string {
  return id.split('/').pop()?.replace(/_/g, ' ') ?? id
}

/** Identifies one city in a zone ("America/Chicago|Houston"), since several cities share a zone. */
export function cityKey(id: string, city: string): string {
  return `${id}|${city}`
}

/**
 * Splits a city key into its current zone ID and city. A bare zone ID, saved before keys carried
 * the city, gets the city defaultCity picks for it (by default the one named in the ID).
 */
export function parseCityKey(
  key: string,
  defaultCity: (id: string) => string = cityFromId
): { id: string; city: string } {
  const sep = key.indexOf('|')
  const id = canonicalTimezoneId(sep === -1 ? key : key.slice(0, sep))
  const city = sep === -1 ? '' : key.slice(sep + 1).trim()
  return { id, city: city || defaultCity(id) }
}

/**
 * Maps an IANA ID to the grid's region sections (REGION_ORDER), e.g. "America/Halifax" -> "Americas".
 * The raw prefix ("America", "Pacific") matches no section, so those cards would never render.
 */
export function regionFromId(id: string): string {
  const prefix = id.split('/')[0]
  if (prefix === 'Europe' || prefix === 'Asia' || prefix === 'Africa') return prefix
  if (prefix === 'America') return 'Americas'
  if (prefix === 'Australia' || prefix === 'Pacific') return 'Oceania'
  return 'Other'
}

/** Current ID -> city name before the rename, where it differs (e.g. "Europe/Kyiv" -> "Kiev"). */
const FORMER_CITY = new Map(
  [...LEGACY_TIMEZONE_IDS]
    .filter(([legacy, current]) => cityFromId(legacy) !== cityFromId(current))
    .map(([legacy, current]): [string, string] => [current, cityFromId(legacy)])
)

/** Lowercase without accents, so "sao paulo" finds "São Paulo". */
function foldName(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

let searchList: TimezoneSearchEntry[] | null = null

/**
 * Returns every searchable city: the app's own list first (popular first, with proper names such as
 * "São Paulo", and cities that share a zone like Mumbai or Boston), then every other IANA zone under
 * the city in its ID. A zone the app already lists adds its own name as an alias ("Malta" finds
 * Valletta) rather than a duplicate entry. Built once, then cached.
 */
export function getTimezoneSearchList(): TimezoneSearchEntry[] {
  if (searchList) return searchList
  let ids: string[] = []
  try {
    if (typeof Intl.supportedValuesOf === 'function') ids = Intl.supportedValuesOf('timeZone')
  } catch { /* fall through */ }

  const entries: TimezoneSearchEntry[] = []
  const citiesByZone = new Map<string, TimezoneSearchEntry[]>()
  const seen = new Set<string>()
  for (const t of ALL_TIMEZONES) {
    const id = canonicalTimezoneId(t.id)
    const key = cityKey(id, t.city)
    if (seen.has(key)) continue
    seen.add(key)
    const entry: TimezoneSearchEntry = { id, city: t.city }
    entries.push(entry)
    citiesByZone.set(id, [...(citiesByZone.get(id) ?? []), entry])
  }

  for (const id of [...new Set(ids.map(canonicalTimezoneId))].sort()) {
    const zoneCity = cityFromId(id)
    const former = FORMER_CITY.get(id)
    const cities = citiesByZone.get(id)
    if (!cities) {
      entries.push(former ? { id, city: zoneCity, aliases: [former] } : { id, city: zoneCity })
      continue
    }
    const covers = (entry: TimezoneSearchEntry, name: string) =>
      foldName(entry.city).includes(foldName(name))
    const target = cities.find((c) => covers(c, zoneCity)) ?? cities[0]
    for (const name of former ? [zoneCity, former] : [zoneCity]) {
      if (!cities.some((c) => covers(c, name))) target.aliases = [...(target.aliases ?? []), name]
    }
  }
  searchList = entries
  return searchList
}

/** Matches city, alias or zone ID, ignoring case and accents; exact and prefix name matches rank first. */
export function searchTimezones(
  query: string,
  allTimezones: TimezoneSearchEntry[],
  limit = 20
): TimezoneSearchEntry[] {
  const q = foldName(query.trim())
  if (!q) return []
  const idQuery = q.replace(/ /g, '_')
  const rank = (tz: TimezoneSearchEntry): number => {
    const names = [tz.city, ...(tz.aliases ?? [])].map(foldName)
    if (names.some((n) => n === q)) return 0
    if (names.some((n) => n.startsWith(q))) return 1
    if (names.some((n) => n.includes(q))) return 2
    return tz.id.toLowerCase().includes(idQuery) ? 3 : -1
  }
  return allTimezones
    .map((tz) => ({ tz, r: rank(tz) }))
    .filter((m) => m.r >= 0)
    .sort((a, b) => a.r - b.r)
    .slice(0, limit)
    .map((m) => m.tz)
}
