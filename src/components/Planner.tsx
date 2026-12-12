import { useEffect, useMemo, useRef, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react'
import { useStore } from '../hooks/useStore.ts'
import { availability, AVAILABILITY_LABELS } from '../lib/availability.ts'
import { copyText } from '../lib/clipboard.ts'
import {
  MAX_PLANNER_PLACES,
  MEETING_LENGTHS,
  meetingIcs,
  meetingLines,
  plannerDay,
  plannerShareUrl,
  sharedWorkingWindows,
} from '../lib/meeting.ts'
import {
  addDays,
  dayDiff,
  formatDay,
  formatDuration,
  formatLongDay,
  formatTime,
  instantInZone,
  isValidZone,
  MINUTE_MS,
  relativeDay,
  shortZoneLabel,
  WEEKDAYS,
  zonedTime,
} from '../lib/time.ts'
import { placeFromKey } from '../lib/zones.ts'
import { addToPlanner, plannerStore, removeFromPlanner } from '../store/planner.ts'
import type { Settings } from '../store/settings.ts'
import { toast } from '../store/toast.ts'
import type { Place, ZonedTime } from '../types.ts'
import { Icon } from './Icon.tsx'
import { SearchBox } from './SearchBox.tsx'
import styles from './Planner.module.css'

interface PlannerProps {
  /** Selected meeting start (the app's base time), as epoch ms. */
  time: number
  now: number
  live: boolean
  /** Place whose day the timeline shows. */
  reference: Place
  localPlace: Place
  favorites: readonly string[]
  settings: Settings
  minutes: number
  onMinutesChange: (minutes: number) => void
  onPin: (date: Date | null) => void
  /** How many of the user's own cities a shared plan just replaced; 0 for none. */
  replaced: number
  /** Puts the replaced cities back. */
  onRestore: () => void
  /** Keeps the shared plan and hides the offer to restore. */
  onKeepShared: () => void
}

/* Space between hour columns, in px; matches --gap in Planner.module.css */
const GAP = 2

/** Hour label for a column: "15" or "3p", with minutes for zones on a half or quarter hour ("15:30"). */
function hourLabel(t: ZonedTime, use24h: boolean): string {
  const minutes = t.minute ? `:${String(t.minute).padStart(2, '0')}` : ''
  if (use24h) return `${String(t.hour).padStart(2, '0')}${minutes}`
  return `${t.hour % 12 || 12}${minutes}${t.hour < 12 ? 'a' : 'p'}`
}

function downloadFile(name: string, type: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Meeting planner: one row per city across the reference place's day, colored by what people there
 * are likely doing, with the hours everyone is at work outlined. Picking an hour sets the app's time.
 */
export function Planner({
  time,
  now,
  live,
  reference,
  localPlace,
  favorites,
  settings,
  minutes,
  onMinutesChange,
  onPin,
  replaced,
  onRestore,
  onKeepShared,
}: PlannerProps) {
  const { use24h, workStart, workEnd } = settings
  const keys = useStore(plannerStore)
  const places = useMemo(() => keys.map((k) => placeFromKey(k)).filter((p) => isValidZone(p.zone)), [keys])
  const hourButtons = useRef<(HTMLButtonElement | null)[]>([])
  const removeButtons = useRef(new Map<string, HTMLButtonElement>())
  const searchInput = useRef<HTMLInputElement>(null)
  const scroller = useRef<HTMLDivElement>(null)

  const zone = reference.zone
  const refT = zonedTime(new Date(time), zone)
  const { year = 0, month = 0, day: dayOfMonth = 0 } = refT ?? {}
  const day = useMemo(
    () => (year ? plannerDay(zone, { year, month, day: dayOfMonth }) : null),
    [zone, year, month, dayOfMonth]
  )
  const windows = useMemo(
    () => (day && places.length > 1 ? sharedWorkingWindows(places, day.start, day.end, workStart, workEnd) : []),
    [day, places, workStart, workEnd]
  )
  const todayT = zonedTime(new Date(now), zone)
  const selectedIndex = day ? day.hours.findIndex((h, i) => time >= h && time < (day.hours[i + 1] ?? day.end)) : -1
  const hasTimeline = places.length > 0

  /* Narrow screens show part of the day: bring the chosen hour into view when it's hidden */
  useEffect(() => {
    const box = scroller.current
    const hour = hourButtons.current[selectedIndex]
    const label = box?.querySelector<HTMLElement>('[data-label]')
    if (!box || !hour || !label) return
    const visibleFrom = box.scrollLeft + label.offsetWidth
    const visibleTo = box.scrollLeft + box.clientWidth
    if (hour.offsetLeft >= visibleFrom && hour.offsetLeft + hour.offsetWidth <= visibleTo) return
    box.scrollLeft = hour.offsetLeft - label.offsetWidth - (box.clientWidth - label.offsetWidth - hour.offsetWidth) / 2
  }, [selectedIndex, day, hasTimeline])

  if (!refT || !day || !todayT) return null

  const full = places.length >= MAX_PLANNER_PLACES
  const missingFavorites = favorites.filter((k) => !keys.includes(k))
  /*
   * Horizontal position of an instant over the hour columns, from 0 to 1. Columns are equally wide
   * but not always equally long (clocks moving by half an hour make one 30 or 90 minutes), so an
   * instant is placed within its own column. Columns are separated by GAP, so the track is
   * (100% + GAP) wide per day in column-plus-gap units: hour boundaries land exactly on column
   * edges, and a band ends GAP short so it stops at its last column's right edge.
   */
  const edges = [...day.hours, day.end]
  const at = (ms: number) => {
    if (ms <= day.start) return 0
    if (ms >= day.end) return 1
    const i = edges.findIndex((edge) => edge > ms) - 1
    return (i + (ms - edges[i]) / (edges[i + 1] - edges[i])) / day.hours.length
  }
  const x = (ms: number) => `calc((100% + ${GAP}px) * ${at(ms)})`
  const band = (from: number, to: number): CSSProperties => ({
    left: x(from),
    width: `max(4px, calc((100% + ${GAP}px) * ${at(to) - at(from)} - ${GAP}px))`,
  })
  /* Meetings start on a whole minute, even while following the live clock */
  const start = new Date(time - (time % MINUTE_MS))
  const end = new Date(start.getTime() + minutes * MINUTE_MS)
  const endT = zonedTime(end, zone)
  const timeIn = (ms: number) => {
    const t = zonedTime(new Date(ms), zone)
    return t ? formatTime(t, use24h) : ''
  }
  const dayName = relativeDay(dayDiff(refT, todayT)) || 'Today'

  const shiftDay = (days: number) => {
    const target = instantInZone(zone, { ...addDays(refT, days), hour: refT.hour, minute: refT.minute })
    if (target) onPin(target)
  }

  const onHourKeyDown = (e: KeyboardEvent, index: number) => {
    const target = e.key === 'ArrowRight' ? index + 1 : e.key === 'ArrowLeft' ? index - 1 : null
    if (target === null || target < 0 || target >= day.hours.length) return
    e.preventDefault()
    onPin(new Date(day.hours[target]))
    hourButtons.current[target]?.focus()
  }

  /* A pressed remove button leaves with its row: focus moves to the next row's, or to search when none is left */
  const remove = (index: number) => {
    const { key } = places[index]
    if (document.activeElement === removeButtons.current.get(key)) {
      const neighbour = places[index + 1] ?? places[index - 1]
      ;(neighbour ? removeButtons.current.get(neighbour.key) : searchInput.current)?.focus()
    }
    removeFromPlanner(key)
  }

  /* For buttons that go once used (adding cities, answering the notice): a keyboard user carries on from search */
  const thenSearch = (action: () => void) => (e: MouseEvent<HTMLButtonElement>) => {
    const fromKeyboard = e.currentTarget.matches(':focus-visible')
    action()
    if (fromKeyboard) searchInput.current?.focus()
  }

  const copyTimes = async () => {
    const ok = await copyText(meetingLines(start, minutes, places, use24h).join('\n'))
    toast(ok ? 'Copied the meeting time for every city' : 'Couldn’t copy: the browser blocked the clipboard')
  }

  const copyLink = async () => {
    const url = plannerShareUrl(location.origin + location.pathname, keys, start, minutes)
    toast((await copyText(url)) ? 'Copied a link to this plan' : 'Couldn’t copy: the browser blocked the clipboard')
  }

  const downloadIcs = () => {
    const pad = (n: number) => String(n).padStart(2, '0')
    const stamp = `${refT.year}-${pad(refT.month)}-${pad(refT.day)}-${pad(refT.hour)}${pad(refT.minute)}`
    downloadFile(`meeting-${stamp}.ics`, 'text/calendar;charset=utf-8', meetingIcs(start, minutes, places, use24h))
  }

  const totalShared = windows.reduce((sum, w) => sum + (w.end - w.start), 0) / MINUTE_MS

  return (
    <div className={styles.planner}>
      {replaced > 0 && (
        <div className={styles.notice} role="note">
          <p className={styles.noticeText}>
            This plan came from a link and replaced the {replaced === 1 ? 'city' : `${replaced} cities`} you had here.
          </p>
          <div className={styles.noticeActions}>
            <button type="button" className="btn" onClick={thenSearch(onRestore)}>
              Restore my {replaced === 1 ? 'city' : 'cities'}
            </button>
            <button type="button" className="btn btn-quiet" onClick={thenSearch(onKeepShared)}>
              Keep this plan
            </button>
          </div>
        </div>
      )}

      <div className={styles.toolbar}>
        <div className={styles.add}>
          <SearchBox
            label="Add a city to the planner"
            placeholder={full ? `The planner holds ${MAX_PLANNER_PLACES} cities` : 'Add a city…'}
            time={time}
            refZone={zone}
            use24h={use24h}
            isAdded={(key) => keys.includes(key)}
            onPick={(place) => addToPlanner([place.key])}
            disabled={full}
            inputRef={searchInput}
          />
          {places.length > 0 && missingFavorites.length > 0 && !full && (
            <button type="button" className="btn" onClick={thenSearch(() => addToPlanner(missingFavorites))}>
              <Icon name="star" size={16} />
              Add my clocks
            </button>
          )}
        </div>
        <div className={styles.dayNav}>
          <button type="button" className="icon-btn" aria-label="Previous day" onClick={() => shiftDay(-1)}>
            <Icon name="chevronLeft" />
          </button>
          <p className={styles.dayTitle} aria-live="polite">
            <strong>{dayName}</strong>
            <span>{formatDay(refT)}</span>
          </p>
          <button type="button" className="icon-btn" aria-label="Next day" onClick={() => shiftDay(1)}>
            <Icon name="chevronRight" />
          </button>
        </div>
      </div>

      {places.length === 0 ? (
        <div className={styles.empty}>
          <h2 className={styles.emptyTitle}>Find a time that works everywhere</h2>
          <p className={styles.emptyText}>
            Add the cities of everyone in the meeting. Each hour is colored by what people there are likely
            doing, and the hours when everyone is at work are outlined.
          </p>
          <div className={styles.emptyActions}>
            <button type="button" className="btn btn-primary" onClick={thenSearch(() => addToPlanner([localPlace.key]))}>
              <Icon name="plus" size={17} />
              Add {localPlace.name}
            </button>
            {favorites.length > 0 && (
              <button type="button" className="btn" onClick={thenSearch(() => addToPlanner(favorites))}>
                <Icon name="star" size={16} />
                Add my clocks
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <p className={styles.overlap} data-found={windows.length > 0 || undefined}>
            {places.length < 2 ? (
              'Add another city to find the hours everyone is at work.'
            ) : windows.length ? (
              <>
                <span>Everyone is at work</span>
                {windows.map((w) => (
                  <button key={w.start} type="button" className={styles.window} onClick={() => onPin(new Date(w.start))}>
                    {timeIn(w.start)}–{timeIn(w.end)}
                  </button>
                ))}
                <span className={styles.overlapNote}>
                  {formatDuration(totalShared)} · {reference.name} time
                </span>
              </>
            ) : (
              `No hours on ${formatDay(refT)} when everyone is at work. Try another day, or change working hours in Settings.`
            )}
          </p>

          <div className={styles.scroller} ref={scroller}>
            <div className={styles.table} style={{ '--cols': day.hours.length } as CSSProperties}>
              <div className={`${styles.row} ${styles.axis}`}>
                <div className={styles.label} data-label>
                  <span className={styles.labelName}>{reference.key === localPlace.key ? 'Your time' : reference.name}</span>
                  <span className={styles.labelSub}>{shortZoneLabel(zone, refT.offset)}</span>
                </div>
                <div className={styles.track} role="group" aria-label={`Hours of ${formatDay(refT)}, ${reference.name} time`}>
                  {day.hours.map((h, i) => {
                    const t = zonedTime(new Date(h), zone)
                    if (!t) return <span key={h} />
                    return (
                      <button
                        key={h}
                        ref={(el) => {
                          hourButtons.current[i] = el
                        }}
                        type="button"
                        className={styles.hour}
                        data-long={hourLabel(t, use24h).length > 5 || undefined}
                        aria-pressed={i === selectedIndex}
                        aria-label={formatTime(t, use24h)}
                        tabIndex={i === Math.max(selectedIndex, 0) ? 0 : -1}
                        onClick={() => onPin(new Date(h))}
                        onKeyDown={(e) => onHourKeyDown(e, i)}
                      >
                        {hourLabel(t, use24h)}
                      </button>
                    )
                  })}
                </div>
              </div>

              {places.map((place, index) => {
                const at = zonedTime(start, place.zone)
                return (
                  <div key={place.key} className={styles.row}>
                    <div className={styles.label}>
                      <span className={styles.labelName} title={place.name}>
                        {place.name}
                      </span>
                      {at && (
                        <span className={styles.labelSub}>
                          {formatTime(at, use24h)} · {shortZoneLabel(place.zone, at.offset)}
                        </span>
                      )}
                      <button
                        ref={(el) => {
                          if (el) removeButtons.current.set(place.key, el)
                          return () => {
                            removeButtons.current.delete(place.key)
                          }
                        }}
                        type="button"
                        className={styles.remove}
                        aria-label={`Remove ${place.name} from the planner`}
                        onClick={() => remove(index)}
                      >
                        <Icon name="close" size={14} />
                      </button>
                    </div>
                    <div className={styles.track} aria-hidden="true">
                      {day.hours.map((h, i) => {
                        const t = zonedTime(new Date(h), place.zone)
                        if (!t) return <span key={h} />
                        const status = availability(t, place.country, workStart, workEnd)
                        const previous = i > 0 ? zonedTime(new Date(day.hours[i - 1]), place.zone) : null
                        const newDay = previous !== null && previous.day !== t.day
                        const label = newDay ? WEEKDAYS[t.weekday] : hourLabel(t, use24h)
                        return (
                          <div
                            key={h}
                            className={styles.cell}
                            data-status={status}
                            data-new-day={newDay || undefined}
                            data-long={label.length > 5 || undefined}
                            title={`${place.name}: ${formatTime(t, use24h)}, ${formatDay(t)} · ${AVAILABILITY_LABELS[status]}`}
                            onClick={() => onPin(new Date(h))}
                          >
                            {label}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}

              <div className={styles.overlay} aria-hidden="true">
                {windows.map((w) => (
                  <div
                    key={w.start}
                    className={styles.shared}
                    style={band(w.start, w.end)}
                  />
                ))}
                <div
                  className={styles.selection}
                  style={band(start.getTime(), end.getTime())}
                />
                {now >= day.start && now < day.end && <div className={styles.now} style={{ left: x(now) }} />}
              </div>
            </div>
          </div>

          <div className={styles.legend} aria-hidden="true">
            {(['work', 'off', 'night', 'weekend'] as const).map((s) => (
              <span key={s} className={styles.legendItem} data-status={s}>
                {AVAILABILITY_LABELS[s]}
              </span>
            ))}
            <span className={styles.legendShared}>Everyone at work</span>
          </div>

          <section className={styles.details} aria-label="Meeting time">
            <div className={styles.detailsHead}>
              <div>
                <p className={styles.detailsLabel}>{live ? 'Right now' : 'Meeting time'}</p>
                <p className={styles.detailsWhen}>
                  {formatLongDay(refT)}, {formatTime(refT, use24h)}–{endT ? formatTime(endT, use24h) : ''}{' '}
                  <span>{reference.name} time</span>
                </p>
              </div>
              <label className={styles.length}>
                <span>Length</span>
                <select className="field" value={minutes} onChange={(e) => onMinutesChange(Number(e.target.value))}>
                  {MEETING_LENGTHS.map((m) => (
                    <option key={m} value={m}>
                      {formatDuration(m)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <ul className={styles.list}>
              {places.map((place) => {
                const from = zonedTime(start, place.zone)
                const to = zonedTime(end, place.zone)
                if (!from || !to) return null
                const status = availability(from, place.country, workStart, workEnd)
                return (
                  <li key={place.key} className={styles.item}>
                    <span className={styles.itemName}>{place.name}</span>
                    <span className={styles.itemTime}>
                      {formatTime(from, use24h)}–{formatTime(to, use24h)}
                    </span>
                    <span className={styles.itemDay}>
                      {[relativeDay(dayDiff(from, refT)), formatDay(from)].filter(Boolean).join(', ')}
                    </span>
                    <span className={styles.status} data-status={status}>
                      {AVAILABILITY_LABELS[status]}
                    </span>
                  </li>
                )
              })}
            </ul>
            <div className={styles.actions}>
              <button type="button" className="btn" onClick={copyTimes}>
                <Icon name="copy" size={16} />
                Copy times
              </button>
              <button type="button" className="btn" onClick={copyLink}>
                <Icon name="link" size={16} />
                Copy link
              </button>
              <button type="button" className="btn" onClick={downloadIcs}>
                <Icon name="calendar" size={16} />
                Add to calendar
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
