import { isWeekendDay } from '../data/countries.ts'
import type { Availability, ZonedTime } from '../types.ts'

/* Hours most people are asleep */
const NIGHT_START = 22
const NIGHT_END = 7

/** True if a minute of the day falls between two whole hours; a span past midnight (22 to 6) wraps. */
function inHours(minute: number, start: number, end: number): boolean {
  const from = start * 60
  const to = end * 60
  return from <= to ? minute >= from && minute < to : minute >= from || minute < to
}

/**
 * What someone in a place is likely doing at a wall time: working (within the user's work hours on a
 * local working day), off work, asleep (10 pm to 7 am), or off for the weekend (the country's own).
 */
export function availability(t: ZonedTime, country: string | undefined, workStart: number, workEnd: number): Availability {
  const minute = t.hour * 60 + t.minute
  const night = inHours(minute, NIGHT_START, NIGHT_END)
  if (isWeekendDay(t.weekday, country)) return night ? 'night' : 'weekend'
  if (inHours(minute, workStart, workEnd)) return 'work'
  return night ? 'night' : 'off'
}

export const AVAILABILITY_LABELS: Record<Availability, string> = {
  work: 'Working hours',
  off: 'Off hours',
  night: 'Night',
  weekend: 'Weekend',
}
