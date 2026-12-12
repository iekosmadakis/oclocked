import { abbreviationsOf } from '../data/abbreviations.ts'
import { CITY_LIST } from '../data/cities.ts'
import { countryName, countryOfZone } from '../data/countries.ts'
import type { Place, Region } from '../types.ts'
import { isValidZone, offsetMinutes, resolvedZone } from './time.ts'

/**
 * Zone IDs with a current name: pre-rename IDs that browsers (via CLDR) still report from
 * Intl.supportedValuesOf, and the IANA links three of the app's cities were once saved under.
 */
const RENAMED_ZONES = new Map<string, string>([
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
  ['America/Montreal', 'America/Toronto'],
  ['Asia/Calcutta', 'Asia/Kolkata'],
  ['Asia/Katmandu', 'Asia/Kathmandu'],
  ['Asia/Rangoon', 'Asia/Yangon'],
  ['Asia/Saigon', 'Asia/Ho_Chi_Minh'],
  ['Atlantic/Faeroe', 'Atlantic/Faroe'],
  ['Australia/Canberra', 'Australia/Sydney'],
  ['Europe/Kiev', 'Europe/Kyiv'],
  ['Europe/Nicosia', 'Asia/Nicosia'],
  ['Pacific/Enderbury', 'Pacific/Kanton'],
  ['Pacific/Ponape', 'Pacific/Pohnpei'],
  ['Pacific/Truk', 'Pacific/Chuuk'],
])

/* Current name -> former name, for browsers older than a rename ("Europe/Kyiv" -> "Europe/Kiev" before Chrome 110) */
const FORMER_ZONES = new Map([...RENAMED_ZONES].map(([former, current]) => [current, former]))

export const UTC_ZONE = 'UTC'
/* IDs that are UTC under another name */
const UTC_ALIASES = /^(?:Etc\/)?(?:UTC|UCT|GMT|GMT[+-]?0|Universal|Zulu|Greenwich)$/

/* The app's own zones, already in the form the rest of the app expects */
const LISTED_ZONES = new Set(Object.values(CITY_LIST).flatMap((list) => list.map(([, zone]) => zone)))
const canonicalZones = new Map<string, string>()

/**
 * The name the app uses for a zone ID: its current name ("Asia/Calcutta" -> "Asia/Kolkata") in its
 * usual spelling ("asia/tokyo" -> "Asia/Tokyo"), unless this browser only knows the former one.
 */
export function canonicalZone(zone: string): string {
  let id = canonicalZones.get(zone)
  if (id === undefined) {
    /* Links and odd spellings (from a hand-written link, say) become the zone the browser means */
    id = LISTED_ZONES.has(zone) ? zone : (resolvedZone(zone) ?? zone)
    if (UTC_ALIASES.test(id)) id = UTC_ZONE
    const current = RENAMED_ZONES.get(id)
    const former = FORMER_ZONES.get(id)
    if (current && isValidZone(current)) id = current
    else if (former && !isValidZone(id) && isValidZone(former)) id = former
    canonicalZones.set(zone, id)
  }
  return id
}

/** A zone's current name, for looking it up in data keyed by current names, even where the browser uses the former. */
function currentName(zone: string): string {
  return RENAMED_ZONES.get(zone) ?? zone
}

/** City named in a zone ID: "America/Port_of_Spain" -> "Port of Spain". */
export function cityFromZone(zone: string): string {
  return zone.split('/').pop()?.replace(/_/g, ' ') ?? zone
}

/** Identifies a place: its zone and name ("America/Chicago|Houston"). */
export function placeKey(zone: string, name: string): string {
  return `${zone}|${name}`
}

/** Region section for a zone outside the app's list, from the zone's area ("America/Halifax" -> "Americas"). */
export function regionFromZone(zone: string): Region {
  const area = zone.split('/')[0]
  if (area === 'Europe' || area === 'Asia' || area === 'Africa') return area
  if (area === 'America') return 'Americas'
  if (area === 'Australia' || area === 'Pacific') return 'Oceania'
  return 'Other'
}

/* Sorts zones added from search after every city in the app's list */
const OUTSIDE_RANK = 10_000

let rank = 0
/** The app's cities, most populous first within each region. */
export const CITIES: Place[] = (Object.entries(CITY_LIST) as [Region, readonly (readonly [string, string])[]][]).flatMap(
  ([region, list]) =>
    list.map(([name, listed]) => {
      const zone = canonicalZone(listed)
      return { key: placeKey(zone, name), zone, name, region, country: countryOfZone(currentName(zone)), rank: ++rank }
    })
)

const CITY_BY_KEY = new Map(CITIES.map((c) => [c.key, c]))
const FIRST_CITY_BY_ZONE = new Map<string, Place>()
for (const city of CITIES) if (!FIRST_CITY_BY_ZONE.has(city.zone)) FIRST_CITY_BY_ZONE.set(city.zone, city)

/** The name most people know a zone by: the app's biggest city in it, else the city in its ID. */
export function defaultCityName(zone: string): string {
  return FIRST_CITY_BY_ZONE.get(zone)?.name ?? cityFromZone(zone)
}

/* Control and bidirectional-formatting characters, which could break a calendar file or reorder text */
const UNSAFE_CHARACTERS = /[\u0000-\u001F\u007F-\u009F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g

/** A place name fit to show and save: line breaks and tabs as spaces, no other control characters, single spaces. */
function cleanName(name: string): string {
  return name.replace(/\s/g, ' ').replace(UNSAFE_CHARACTERS, '').replace(/ {2,}/g, ' ').trim()
}

/**
 * Splits a place key into its current zone and name. A bare zone ID (saved before keys carried
 * the city) gets the name defaultName picks for it, by default the city in the ID.
 */
export function parsePlaceKey(
  key: string,
  defaultName: (zone: string) => string = cityFromZone
): { zone: string; name: string } {
  const sep = key.indexOf('|')
  const zone = canonicalZone((sep === -1 ? key : key.slice(0, sep)).trim())
  const name = sep === -1 ? '' : cleanName(key.slice(sep + 1))
  return { zone, name: name || defaultName(zone) }
}

export const UTC_PLACE: Place = {
  key: placeKey(UTC_ZONE, 'UTC'),
  zone: UTC_ZONE,
  name: 'UTC',
  region: 'Other',
  rank: OUTSIDE_RANK,
  aliases: ['GMT', 'Coordinated Universal Time', 'Zulu'],
}

/** The place for a key: the app's own city where it has it, else one named in the key. */
export function placeFromKey(key: string, defaultName?: (zone: string) => string): Place {
  const { zone, name } = parsePlaceKey(key, defaultName)
  const normalized = placeKey(zone, name)
  if (normalized === UTC_PLACE.key) return UTC_PLACE
  return (
    CITY_BY_KEY.get(normalized) ?? {
      key: normalized,
      zone,
      name,
      region: regionFromZone(zone),
      country: countryOfZone(currentName(zone)),
      rank: OUTSIDE_RANK,
    }
  )
}

/** Second line under a place's name: its country, unless the city is the country (Singapore). */
export function placeSubtitle(place: Place): string {
  if (place.zone === UTC_ZONE) return 'Coordinated Universal Time'
  if (!place.country) return ''
  const country = countryName(place.country)
  return foldName(country) === foldName(place.name) ? '' : country
}

/** Lowercase without accents, so "sao paulo" finds "São Paulo". */
export function foldName(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** Current zone ID -> the city it was named for before a rename, where that differs ("Europe/Kyiv" -> "Kiev"). */
const FORMER_NAMES = new Map(
  [...RENAMED_ZONES]
    .filter(([old, current]) => cityFromZone(old) !== cityFromZone(current))
    .map(([old, current]): [string, string] => [current, cityFromZone(old)])
)

interface SearchEntry {
  place: Place
  /** Folded name and aliases. */
  names: string[]
  country: string
  zone: string
}

let searchIndex: SearchEntry[] | null = null

/**
 * Every searchable place: the app's cities first (proper names such as "São Paulo", and cities that
 * share a zone like Mumbai), then every other zone the browser knows, under the city in its ID.
 * Zone names the app already lists become aliases ("Malta" finds Valletta), as do former names
 * ("Kiev") and abbreviations ("PST" finds Los Angeles). Built once.
 */
function getSearchIndex(): SearchEntry[] {
  if (searchIndex) return searchIndex
  let zones: string[] = []
  try {
    zones = Intl.supportedValuesOf('timeZone')
  } catch {
    /* Older browsers: the app's own cities are still searchable */
  }

  const places: Place[] = CITIES.map((c) => ({ ...c }))
  const byZone = new Map<string, Place[]>()
  for (const p of places) byZone.set(p.zone, [...(byZone.get(p.zone) ?? []), p])

  const covers = (p: Place, name: string) => foldName(p.name).includes(foldName(name))
  for (const zone of [...new Set(zones.map(canonicalZone))].sort()) {
    /* Added once, below, whatever the browser calls it */
    if (zone === UTC_ZONE) continue
    const zoneCity = cityFromZone(zone)
    const former = FORMER_NAMES.get(zone)
    const cities = byZone.get(zone)
    if (!cities) {
      const place = placeFromKey(placeKey(zone, zoneCity))
      places.push(former ? { ...place, aliases: [former] } : place)
      continue
    }
    const target = cities.find((c) => covers(c, zoneCity)) ?? cities[0]
    for (const name of former ? [zoneCity, former] : [zoneCity]) {
      if (!cities.some((c) => covers(c, name))) target.aliases = [...(target.aliases ?? []), name]
    }
  }
  places.push(UTC_PLACE)

  searchIndex = places
    .filter((p) => isValidZone(p.zone))
    .map((place) => ({
      place,
      names: [place.name, ...(place.aliases ?? []), ...abbreviationsOf(currentName(place.zone))].map(foldName),
      country: place.country ? foldName(countryName(place.country)) : '',
      zone: place.zone.toLowerCase(),
    }))
  return searchIndex
}

const startsWord = (text: string, q: string) => text.startsWith(q) || text.includes(` ${q}`) || text.includes(`-${q}`)

/** How well an entry matches: 0 exact name, 1 name or word prefix, 2 inside a name or country, 3 zone ID; -1 none. */
function matchTier(entry: SearchEntry, q: string, zoneQuery: string): number {
  if (entry.names.includes(q)) return 0
  if (entry.names.some((n) => startsWord(n, q))) return 1
  if (entry.names.some((n) => n.includes(q)) || (entry.country && startsWord(entry.country, q))) return 2
  if (entry.country.includes(q) || entry.zone.includes(zoneQuery)) return 3
  return -1
}

/** Places matching a query by name, alias, country or zone ID, ignoring case and accents; best matches first. */
export function searchPlaces(query: string, limit = 20): Place[] {
  const q = foldName(query.trim())
  if (!q) return []
  const zoneQuery = q.replace(/ /g, '_')
  const matches: { place: Place; tier: number; index: number }[] = []
  getSearchIndex().forEach((entry, index) => {
    const tier = matchTier(entry, q, zoneQuery)
    if (tier >= 0) matches.push({ place: entry.place, tier, index })
  })
  matches.sort((a, b) => a.tier - b.tier || a.index - b.index)
  return matches.slice(0, limit).map((m) => m.place)
}

export type PlaceOrder = 'added' | 'population' | 'name' | 'time'

/** Places in an order: as given, biggest first, A–Z, or west to east by their current offset. */
export function sortPlaces(places: readonly Place[], order: PlaceOrder, time: number): Place[] {
  const sorted = [...places]
  if (order === 'added') return sorted
  if (order === 'population') return sorted.sort((a, b) => a.rank - b.rank)
  if (order === 'name') return sorted.sort((a, b) => a.name.localeCompare(b.name))
  const date = new Date(time)
  const offsets = new Map(places.map((p) => [p.key, offsetMinutes(date, p.zone) ?? 0]))
  return sorted.sort(
    (a, b) => offsets.get(a.key)! - offsets.get(b.key)! || a.rank - b.rank || a.name.localeCompare(b.name)
  )
}
