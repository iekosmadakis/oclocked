import type { Place } from '../types.ts'
import { availability } from './availability.ts'
import {
  addDays,
  formatDay,
  formatTime,
  inTravelRange,
  instantInZone,
  instantsInZone,
  isValidZone,
  MINUTE_MS,
  shortZoneLabel,
  zonedTime,
} from './time.ts'
import { parsePlaceKey, placeKey } from './zones.ts'

export const MAX_PLANNER_PLACES = 8
export const MEETING_LENGTHS = [30, 45, 60, 90, 120]
export const DEFAULT_MEETING_LENGTH = 60

export interface PlannerDay {
  /** The day's first instant (local midnight, or the first time after it when midnight is skipped), as epoch ms. */
  start: number
  /** The next day's first instant. */
  end: number
  /**
   * Start of each column, one per hour on the clock: 24, or 23 or 25 on a day the clocks change. A
   * column ends where the next begins, so one can be shorter or longer when clocks move by half an hour.
   */
  hours: number[]
}

/** The hours of a calendar day in a zone, from its first instant to the next day's. */
export function plannerDay(zone: string, date: { year: number; month: number; day: number }): PlannerDay | null {
  const start = instantInZone(zone, { ...date, hour: 0, minute: 0 })?.getTime()
  const end = instantInZone(zone, { ...addDays(date, 1), hour: 0, minute: 0 })?.getTime()
  if (start === undefined || end === undefined || end <= start) return null
  const hours = new Set([start])
  for (let hour = 1; hour < 24; hour++) {
    const wall = { ...date, hour, minute: 0 }
    /* A repeated hour gets a column for each reading; a skipped one is read just after the jump */
    const readings = instantsInZone(zone, wall)
    const instants = readings?.length ? readings : [instantInZone(zone, wall)?.getTime()]
    for (const t of instants) if (t !== undefined && t > start && t < end) hours.add(t)
  }
  return { start, end, hours: [...hours].sort((a, b) => a - b) }
}

export interface TimeWindow {
  start: number
  end: number
}

/* Offsets are whole quarter hours, so every place's work hours begin and end on a 15-minute step */
const STEP = 15 * MINUTE_MS

/** Spans between two instants when every place is within work hours on one of its working days. */
export function sharedWorkingWindows(
  places: readonly Pick<Place, 'zone' | 'country'>[],
  from: number,
  to: number,
  workStart: number,
  workEnd: number
): TimeWindow[] {
  const windows: TimeWindow[] = []
  if (!places.length) return windows
  for (let t = from; t < to; t += STEP) {
    const date = new Date(t)
    const shared = places.every((p) => {
      const local = zonedTime(date, p.zone)
      return local !== null && availability(local, p.country, workStart, workEnd) === 'work'
    })
    if (!shared) continue
    const last = windows[windows.length - 1]
    if (last && last.end === t) last.end = Math.min(t + STEP, to)
    else windows.push({ start: t, end: Math.min(t + STEP, to) })
  }
  return windows
}

/** One line per place: "Tokyo: 22:00–23:00, Fri 12 Dec (JST)". */
export function meetingLines(start: Date, minutes: number, places: readonly Place[], use24h: boolean): string[] {
  const end = new Date(start.getTime() + minutes * MINUTE_MS)
  return places.flatMap((p) => {
    const from = zonedTime(start, p.zone)
    const to = zonedTime(end, p.zone)
    if (!from || !to) return []
    return [`${p.name}: ${formatTime(from, use24h)}–${formatTime(to, use24h)}, ${formatDay(from)} (${shortZoneLabel(p.zone, from.offset)})`]
  })
}

/** "20261215T150000Z" */
function icsStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

/** Escapes text for an iCalendar value. Line breaks become \n; other control characters aren't allowed. */
function icsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/[\u0000-\u0008\u000A-\u001F\u007F]/g, '')
}

/** Folds an iCalendar line into chunks of at most 75 octets, as RFC 5545 requires. */
function icsFold(line: string): string {
  const encoder = new TextEncoder()
  const chunks: string[] = []
  let chunk = ''
  let size = 0
  for (const char of line) {
    const bytes = encoder.encode(char).length
    /* Continuation lines start with a space, which counts toward their 75 */
    if (size + bytes > (chunks.length ? 74 : 75)) {
      chunks.push(chunk)
      chunk = ''
      size = 0
    }
    chunk += char
    size += bytes
  }
  chunks.push(chunk)
  return chunks.join('\r\n ')
}

/** A calendar file (.ics) with one event at the chosen time, listing it in every place. */
export function meetingIcs(
  start: Date,
  minutes: number,
  places: readonly Place[],
  use24h: boolean,
  now = new Date()
): string {
  const end = new Date(start.getTime() + minutes * MINUTE_MS)
  const uid = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2)}`
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//OClocked//Meeting planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}@oclocked`,
    `DTSTAMP:${icsStamp(now)}`,
    `DTSTART:${icsStamp(start)}`,
    `DTEND:${icsStamp(end)}`,
    'SUMMARY:Meeting',
    `DESCRIPTION:${icsText(meetingLines(start, minutes, places, use24h).join('\n'))}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.map(icsFold).join('\r\n') + '\r\n'
}

/** "20261215T1500Z" */
function compactUtc(date: Date): string {
  return date.toISOString().slice(0, 16).replace(/[-:]/g, '') + 'Z'
}

/** Reads compactUtc's format; null for anything else, including dates that don't exist ("20261340T…"). */
function parseCompactUtc(text: string): Date | null {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})Z$/.exec(text)
  if (!match) return null
  const [year, month, day, hour, minute] = match.slice(1).map(Number)
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  date.setUTCHours(hour, minute)
  const exact =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute
  return exact ? date : null
}

/** A link that opens the planner with these places, the chosen time and the meeting length. */
export function plannerShareUrl(base: string, keys: readonly string[], start: Date, minutes: number): string {
  const url = new URL(base)
  url.search = ''
  url.hash = 'planner'
  for (const key of keys) url.searchParams.append('city', key)
  url.searchParams.set('at', compactUtc(start))
  url.searchParams.set('for', String(minutes))
  /* Slashes are allowed in a query; leaving them readable keeps a pasted link recognizable */
  return url.href.replaceAll('%2F', '/')
}

export interface SharedPlan {
  keys: string[]
  start: Date | null
  minutes: number | null
}

/* Names come from links anyone can write; long ones are cut rather than trusted */
const MAX_NAME_LENGTH = 60
/* A planner link holds at most MAX_PLANNER_PLACES cities; reading further only lets a crafted link stall the page */
const MAX_LINK_CITIES = MAX_PLANNER_PLACES * 2

/** Reads a plan from a link made by plannerShareUrl; null if the link carries no valid city. */
export function readSharedPlan(search: string): SharedPlan | null {
  const params = new URLSearchParams(search)
  const keys = new Set<string>()
  for (const raw of params.getAll('city').slice(0, MAX_LINK_CITIES)) {
    const { zone, name } = parsePlaceKey(raw)
    /* Cut by character, so a name never ends in half an emoji */
    if (isValidZone(zone)) keys.add(placeKey(zone, [...name].slice(0, MAX_NAME_LENGTH).join('').trim()))
    if (keys.size === MAX_PLANNER_PLACES) break
  }
  if (!keys.size) return null

  const start = parseCompactUtc(params.get('at') ?? '')
  const minutes = Number(params.get('for'))
  return {
    keys: [...keys],
    start: start && inTravelRange(start) ? start : null,
    minutes: MEETING_LENGTHS.includes(minutes) ? minutes : null,
  }
}
