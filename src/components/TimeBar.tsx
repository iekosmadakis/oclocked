import { useRef, useState, type KeyboardEvent } from 'react'
import { useNow } from '../hooks/useNow.ts'
import {
  clockParts,
  FIRST_YEAR,
  formatDuration,
  formatLongDay,
  formatTime,
  instantInZone,
  LAST_YEAR,
  MINUTE_MS,
  parseTimeInput,
  zonedTime,
  zoneLabel,
  type WallTime,
} from '../lib/time.ts'
import type { Place, ZonedTime } from '../types.ts'
import { Icon } from './Icon.tsx'
import styles from './TimeBar.module.css'

interface TimeBarProps {
  now: Date
  /** The instant every view shows: now, or the time travelled to. */
  baseTime: Date
  live: boolean
  /** Place whose clock the controls read and set. */
  reference: Place
  /** Key of the place in the user's own zone. */
  localKey: string
  /** Places the reference can be switched to. */
  options: Place[]
  use24h: boolean
  /** Travel to an instant, or back to now with null. */
  onPin: (date: Date | null) => void
  onReferenceChange: (key: string) => void
}

const pad = (n: number) => String(n).padStart(2, '0')
const STEPS_PER_HOUR = 4

/** "In 2h 39m", "In 1d 20h", "12 days ago". */
function fromNow(ms: number): string {
  const minutes = Math.round(ms / MINUTE_MS)
  if (minutes === 0) return 'Now'
  const abs = Math.abs(minutes)
  const hours = Math.round(abs / 60)
  const days = Math.floor(hours / 24)
  const span =
    abs < 24 * 60
      ? formatDuration(abs)
      : days >= 7 || hours % 24 === 0
        ? `${Math.round(hours / 24)} ${Math.round(hours / 24) === 1 ? 'day' : 'days'}`
        : `${days}d ${hours % 24}h`
  return minutes > 0 ? `In ${span}` : `${span} ago`
}

function Digits({ t, use24h, seconds }: { t: ZonedTime; use24h: boolean; seconds: boolean }) {
  const { digits, period } = clockParts(t, use24h)
  return (
    <p className={styles.time}>
      {digits}
      {seconds && <span className={styles.seconds}>:{pad(t.second)}</span>}
      {period && <span className={styles.period}>{period}</span>}
    </p>
  )
}

/* Ticks every second on its own, so only this line re-renders that often */
function LiveDigits({ zone, use24h }: { zone: string; use24h: boolean }) {
  const now = useNow('second')
  const t = zonedTime(now, zone)
  return t ? <Digits t={t} use24h={use24h} seconds /> : null
}

function tickLabel(hour: number, use24h: boolean): string {
  if (use24h) return pad(hour % 24)
  const h = hour % 12 || 12
  return `${h}${hour % 24 < 12 ? 'a' : 'p'}`
}

/**
 * The reference clock and the time-travel controls: drag through the day, type a time, pick a date,
 * or switch the zone they work in. Every clock and the planner follow the time chosen here.
 */
export function TimeBar({ now, baseTime, live, reference, localKey, options, use24h, onPin, onReferenceChange }: TimeBarProps) {
  /* What's typed in the time and date fields, until it's used or abandoned */
  const [draft, setDraft] = useState<string | null>(null)
  const [dateDraft, setDateDraft] = useState<string | null>(null)
  const [invalid, setInvalid] = useState(false)
  /* Escape abandons the typed time; the blur that follows mustn't use it */
  const cancelled = useRef(false)
  const zone = reference.zone
  const today = zonedTime(now, zone)
  /* Should the chosen moment ever be unreadable, show now rather than nothing, so "Back to now" stays */
  const t = zonedTime(baseTime, zone) ?? today
  if (!t || !today) return null

  const setWall = (changes: Partial<WallTime>, gap?: 'later' | 'earlier') => {
    const wall: WallTime = { year: t.year, month: t.month, day: t.day, hour: t.hour, minute: t.minute, ...changes }
    const date = instantInZone(zone, wall, gap)
    if (date) onPin(date)
  }

  const commitDraft = () => {
    if (draft === null) return true
    const parsed = parseTimeInput(draft)
    if (!parsed) return false
    setWall(parsed)
    setDraft(null)
    return true
  }

  const onTimeKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') setInvalid(!commitDraft())
    else if (e.key === 'Escape') {
      cancelled.current = true
      e.currentTarget.blur()
    }
  }

  const step = Math.floor((t.hour * 60 + t.minute) / (60 / STEPS_PER_HOUR))
  const isLocal = reference.key === localKey

  return (
    <section className={styles.bar} aria-label="Time">
      <div className={styles.clock}>
        <p className={styles.eyebrow}>
          {live ? (
            <span className={styles.live}>
              <span className={styles.liveDot} aria-hidden="true" />
              Now
            </span>
          ) : (
            <span className={styles.travel}>{fromNow(baseTime.getTime() - now.getTime())}</span>
          )}
          <span className={styles.place}>{isLocal ? `Your time · ${reference.name}` : reference.name}</span>
        </p>
        {live ? <LiveDigits zone={zone} use24h={use24h} /> : <Digits t={t} use24h={use24h} seconds={false} />}
        <p className={styles.date}>
          {formatLongDay(t)}
          {t.year !== today.year && ` ${t.year}`}
          <span className={styles.zone}>{zoneLabel(zone, t.offset)}</span>
        </p>
      </div>

      <div className={styles.controls}>
        <div className={styles.slider}>
          <input
            type="range"
            className={styles.range}
            min={0}
            max={24 * STEPS_PER_HOUR - 1}
            value={step}
            aria-label={`Time of day in ${reference.name}`}
            aria-valuetext={formatTime(t, use24h)}
            onChange={(e) => {
              const v = Number(e.target.value)
              /* Moving back into an hour the clocks skip lands before it, so the slider can cross it both ways */
              setWall(
                { hour: Math.floor(v / STEPS_PER_HOUR), minute: (v % STEPS_PER_HOUR) * (60 / STEPS_PER_HOUR) },
                v < step ? 'earlier' : 'later'
              )
            }}
          />
          <div className={styles.ticks} aria-hidden="true">
            {[0, 6, 12, 18, 24].map((h) => (
              <span key={h}>{tickLabel(h, use24h)}</span>
            ))}
          </div>
        </div>

        <div className={styles.inputs}>
          <input
            className={`field ${styles.timeInput}`}
            aria-label={`Time in ${reference.name}`}
            aria-invalid={invalid || undefined}
            title="Type a time, like 14:30 or 2:30 pm"
            value={draft ?? formatTime(t, use24h)}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              setDraft(e.target.value)
              setInvalid(false)
            }}
            onBlur={() => {
              if (!cancelled.current) commitDraft()
              cancelled.current = false
              setDraft(null)
              setInvalid(false)
            }}
            onKeyDown={onTimeKeyDown}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="done"
          />
          <input
            type="date"
            className={`field ${styles.dateInput}`}
            aria-label={`Date in ${reference.name}`}
            min={`${FIRST_YEAR}-01-01`}
            max={`${LAST_YEAR}-12-31`}
            value={dateDraft ?? `${t.year}-${pad(t.month)}-${pad(t.day)}`}
            onChange={(e) => {
              const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e.target.value)
              const year = Number(match?.[1])
              /*
               * While a year is typed, the field reports every keystroke as a date (0002, 0020, 0202):
               * hold those, and anything else outside the range, until a whole year is in
               */
              if (!match || year < FIRST_YEAR || year > LAST_YEAR) {
                setDateDraft(e.target.value)
                return
              }
              setDateDraft(null)
              setWall({ year, month: Number(match[2]), day: Number(match[3]) })
            }}
            onBlur={() => setDateDraft(null)}
          />
          <select
            className={`field ${styles.reference}`}
            aria-label="Time zone these controls use"
            value={reference.key}
            onChange={(e) => onReferenceChange(e.target.value)}
          >
            {options.map((p) => (
              <option key={p.key} value={p.key}>
                {p.key === localKey ? `${p.name} (your time)` : p.name}
              </option>
            ))}
          </select>
          {!live && (
            <button type="button" className={`btn btn-primary ${styles.now}`} onClick={() => onPin(null)}>
              <Icon name="clock" size={17} />
              Back to now
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
