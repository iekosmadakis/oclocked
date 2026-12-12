export type Region = 'Europe' | 'Americas' | 'Asia' | 'Africa' | 'Oceania' | 'Other'

/** A place with a clock: one of the app's cities, or a zone added from search under the city in its name. */
export interface Place {
  /** Zone and name ("America/Chicago|Houston"): several cities share a zone, and each is saved on its own. */
  key: string
  /** Current IANA zone ID. */
  zone: string
  name: string
  region: Region
  /** ISO 3166-1 alpha-2 code; absent for UTC. */
  country?: string
  /** Position in the app's list, most populous first within a region; zones outside the list come last. */
  rank: number
  /** Other names search finds it by: a former name ("Kiev") or the zone's own city ("Malta" for Valletta). */
  aliases?: string[]
}

/** Wall-clock reading of a zone at an instant. */
export interface ZonedTime {
  year: number
  /** 1–12 */
  month: number
  day: number
  /** 0 = Sunday … 6 = Saturday */
  weekday: number
  /** 0–23 */
  hour: number
  minute: number
  second: number
  /** Minutes east of UTC. */
  offset: number
}

/** What a place is likely doing: at work, awake off work, asleep, or off for the weekend. */
export type Availability = 'work' | 'off' | 'night' | 'weekend'
