import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import {
  getTimezoneSearchList,
  searchTimezones,
  getTimeInTimezone,
  getUtcOffset,
  getOffsetMinutes,
  isValidTimezone,
  cityKey,
  parseCityKey,
} from '../utils/timezone'
import { getPlannerCities, savePlannerCities } from '../store/PlannerStore'
import { STORAGE_KEYS } from '../constants'
import { useClickOutside } from '../hooks/useClickOutside'
import styles from './MeetingPlanner.module.css'

interface MeetingPlannerProps {
  baseTime: Date
  use24h: boolean
  userTimezone: string
  workStart: number
  workEnd: number
}

const MAX_ZONES = 6
const HOURS = Array.from({ length: 24 }, (_, i) => i)

function formatHourLabel(h: number, use24h: boolean): string {
  if (use24h) return h.toString().padStart(2, '0')
  if (h === 0) return '12a'
  if (h < 12) return `${h}a`
  if (h === 12) return '12p'
  return `${h - 12}p`
}

const DAY_MINUTES = 24 * 60

/** True if a zone-local minute of the day falls in work hours; supports shifts that cross midnight. */
function isWorkMinute(minute: number, workStart: number, workEnd: number): boolean {
  const start = workStart * 60
  const end = workEnd * 60
  return start <= end ? minute >= start && minute < end : minute >= start || minute < end
}

interface OverlapWindow {
  /** Base-time minute of the day the shared window starts. */
  start: number
  /** Window length in minutes. */
  duration: number
}

/**
 * Returns the base-time windows where every zone is within work hours, at minute precision
 * so :30/:45 offsets are exact. A window crossing midnight is one window. Null if nothing to compare.
 */
function computeOverlap(
  zones: string[],
  baseTime: Date,
  userTimezone: string,
  workStart: number,
  workEnd: number
): OverlapWindow[] | null {
  if (zones.length < 2) return null

  const userOff = getOffsetMinutes(baseTime, userTimezone)
  if (userOff === null) return null

  const diffs: number[] = []
  for (const tz of zones) {
    const off = getOffsetMinutes(baseTime, tz)
    if (off === null) return null
    diffs.push(off - userOff)
  }

  const windows: OverlapWindow[] = []
  for (let m = 0; m < DAY_MINUTES; m++) {
    /* zone-local minute = base minute + (zone offset - user offset) */
    const shared = diffs.every((d) =>
      isWorkMinute((((m + d) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES, workStart, workEnd)
    )
    if (!shared) continue
    const last = windows[windows.length - 1]
    if (last && last.start + last.duration === m) last.duration++
    else windows.push({ start: m, duration: 1 })
  }

  /* Join the window running into midnight with the one starting at 00:00 */
  const first = windows[0]
  const last = windows[windows.length - 1]
  if (windows.length > 1 && first.start === 0 && last.start + last.duration === DAY_MINUTES) {
    last.duration += first.duration
    windows.shift()
  }
  return windows
}

function getLocalHourForColumn(
  column: number,
  zoneOffset: number,
  userOffset: number
): number {
  const diff = zoneOffset - userOffset
  const localMinute = column * 60 + diff
  return ((localMinute % 1440) + 1440) % 1440 / 60
}

function formatMinuteOfDay(minute: number, use24h: boolean): string {
  const m = minute % DAY_MINUTES
  const h = Math.floor(m / 60)
  const mm = (m % 60).toString().padStart(2, '0')
  if (use24h) return `${h.toString().padStart(2, '0')}:${mm}`
  const period = h >= 12 ? 'PM' : 'AM'
  return `${h % 12 || 12}:${mm} ${period}`
}

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}m`
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

function describeOverlap(windows: OverlapWindow[], use24h: boolean): string {
  if (windows.length === 0) return 'No shared work hours'
  const ranges = windows
    .map((w) => `${formatMinuteOfDay(w.start, use24h)} – ${formatMinuteOfDay(w.start + w.duration, use24h)}`)
    .join(', ')
  const total = windows.reduce((sum, w) => sum + w.duration, 0)
  return `Overlap: ${ranges} base time (${formatDuration(total)})`
}

/** Meeting planner with 24h timeline showing work hour overlap across timezones. */
export function MeetingPlanner({ baseTime, use24h, userTimezone, workStart, workEnd }: MeetingPlannerProps) {
  /* City keys ("America/Chicago|Houston"), so a city added from search keeps its name */
  const [cities, setCities] = useState<string[]>(getPlannerCities)
  const [query, setQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)
  const allTimezones = getTimezoneSearchList()

  const entries = useMemo(
    () => cities.map((key) => ({ key, ...parseCityKey(key) })),
    [cities]
  )
  const zones = useMemo(() => entries.map((e) => e.id), [entries])

  useEffect(() => {
    savePlannerCities(cities)
  }, [cities])

  useEffect(() => {
    /* Another tab changed the planner: adopt its list so the next save here doesn't overwrite it */
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.planner || e.key === null) setCities(getPlannerCities())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useClickOutside(searchRef, useCallback(() => setSearchFocused(false), []), searchFocused)

  const results = useMemo(
    () =>
      searchTimezones(query, allTimezones, 8).filter(
        (tz) => !cities.includes(cityKey(tz.id, tz.city))
      ),
    [query, allTimezones, cities]
  )

  const showResults = searchFocused && query.trim().length > 0

  const addCity = useCallback((id: string, city: string) => {
    const key = cityKey(id, city)
    if (cities.length >= MAX_ZONES || cities.includes(key)) return
    if (!isValidTimezone(id)) return
    setCities((prev) => [...prev, key])
    setQuery('')
  }, [cities])

  const removeCity = useCallback((key: string) => {
    setCities((prev) => prev.filter((k) => k !== key))
  }, [])

  const userOff = getOffsetMinutes(baseTime, userTimezone)
  const overlap = useMemo(
    () => computeOverlap(zones, baseTime, userTimezone, workStart, workEnd),
    [zones, baseTime, userTimezone, workStart, workEnd]
  )

  const currentHour = baseTime.getHours() + baseTime.getMinutes() / 60

  return (
    <div className={styles.planner}>
      <div className={styles.header}>
        <div className={styles.searchArea} ref={searchRef}>
          <input
            type="search"
            className={styles.searchInput}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            placeholder={zones.length >= MAX_ZONES ? 'Max 6 cities' : 'Add city...'}
            disabled={zones.length >= MAX_ZONES}
            aria-label="Add city to planner"
          />
          {showResults && results.length > 0 && (
            <div className={styles.searchResults}>
              {results.map((tz) => (
                <button
                  key={cityKey(tz.id, tz.city)}
                  type="button"
                  className={styles.searchRow}
                  onClick={() => addCity(tz.id, tz.city)}
                >
                  <span className={styles.searchCity}>{tz.city}</span>
                  <span className={styles.searchId}>{tz.id}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {zones.length > 0 && (
          <div className={styles.chips}>
            {entries.map(({ key, city }) => (
              <span key={key} className={styles.chip}>
                <span className={styles.chipLabel}>{city}</span>
                <button
                  type="button"
                  className={styles.chipRemove}
                  onClick={() => removeCity(key)}
                  aria-label={`Remove ${city}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {overlap && (
        <div className={styles.overlapSummary}>
          <span className={styles.overlapIcon}>●</span>
          {describeOverlap(overlap, use24h)}
        </div>
      )}

      {zones.length === 0 && (
        <div className={styles.empty}>
          <p>Add cities to compare work hours</p>
          <p className={styles.emptyHint}>The timeline shows work hour overlap across zones</p>
        </div>
      )}

      {zones.length > 0 && (
        <div className={styles.timeline}>
          <div className={styles.barsArea}>
            {entries.map(({ key, id: tz, city }) => {
              const off = getOffsetMinutes(baseTime, tz)
              return (
                <div key={key} className={styles.row}>
                  <div className={styles.label}>
                    <span className={styles.labelCity}>{city}</span>
                    <span className={styles.labelTime}>
                      {getTimeInTimezone(baseTime, tz, use24h)}
                    </span>
                    <span className={styles.labelOffset}>
                      {getUtcOffset(baseTime, tz)}
                    </span>
                  </div>
                  <div className={styles.bar}>
                    {HOURS.map((h) => {
                      const localH = userOff !== null && off !== null
                        ? getLocalHourForColumn(h, off, userOff)
                        : h
                      const localHour = Math.floor(localH)
                      const isWork = isWorkMinute(localH * 60, workStart, workEnd)

                      return (
                        <div
                          key={h}
                          className={`${styles.seg} ${isWork ? styles.segWork : styles.segNight}`}
                          data-hour={`${formatHourLabel(localHour, use24h)} ${city}`}
                        />
                      )
                    })}
                  </div>
                </div>
              )
            })}
            <div className={styles.nowLineArea}>
              <div
                className={styles.nowMarker}
                style={{ left: `${(currentHour / 24) * 100}%` }}
              />
            </div>
          </div>

          <div className={styles.hourLabels}>
            <div className={styles.labelSpacer} />
            <div className={styles.hourTrackWrap}>
              <span className={styles.yourTime}>Base time</span>
              <div className={styles.hourTrack}>
                {HOURS.filter((h) => h % 3 === 0).map((h) => (
                  <span
                    key={h}
                    className={styles.hourTick}
                    style={{ left: `${(h / 24) * 100}%` }}
                  >
                    {formatHourLabel(h, use24h)}
                  </span>
                ))}
                <span
                  className={styles.hourTick}
                  style={{ left: '100%' }}
                >
                  {use24h ? '24' : '12a'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {zones.length === 1 && (
        <p className={styles.hint}>Add another timezone to see overlap</p>
      )}
    </div>
  )
}
