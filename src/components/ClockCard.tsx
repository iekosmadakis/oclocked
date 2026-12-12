import { memo } from 'react'
import { availability, AVAILABILITY_LABELS } from '../lib/availability.ts'
import { copyText } from '../lib/clipboard.ts'
import {
  clockParts,
  dayDiff,
  formatDay,
  formatDiff,
  formatDuration,
  formatLongDay,
  formatTime,
  isDst,
  nextTransition,
  relativeDay,
  shortZoneLabel,
  zonedTime,
  zoneLabel,
} from '../lib/time.ts'
import { placeSubtitle } from '../lib/zones.ts'
import { toast } from '../store/toast.ts'
import type { Place, ZonedTime } from '../types.ts'
import { Icon } from './Icon.tsx'
import styles from './ClockCard.module.css'

interface ClockCardProps {
  place: Place
  /** Instant shown, as epoch ms (a number keeps the memo cheap). */
  time: number
  /** The reference clock at that instant, which differences and "Tomorrow" are relative to. */
  refTime: ZonedTime | null
  use24h: boolean
  workStart: number
  workEnd: number
  favorite: boolean
  onToggleFavorite: (key: string) => void
}

/** One place's clock: time, day, zone, difference, what people there are likely doing, and clock changes ahead. */
export const ClockCard = memo(function ClockCard({
  place,
  time,
  refTime,
  use24h,
  workStart,
  workEnd,
  favorite,
  onToggleFavorite,
}: ClockCardProps) {
  const date = new Date(time)
  const t = zonedTime(date, place.zone)
  if (!t) return null
  const status = availability(t, place.country, workStart, workEnd)
  const { digits, period } = clockParts(t, use24h)
  const relative = refTime ? relativeDay(dayDiff(t, refTime)) : ''
  const subtitle = placeSubtitle(place)
  const change = nextTransition(date, place.zone)
  const changeDay = change && zonedTime(change.at, place.zone)

  const copy = async () => {
    const text = `${place.name}: ${formatTime(t, use24h)} ${shortZoneLabel(place.zone, t.offset)}, ${formatDay(t)}`
    toast((await copyText(text)) ? `Copied “${text}”` : 'Couldn’t copy: the browser blocked the clipboard')
  }

  return (
    <article className={styles.card} aria-label={place.name}>
      <div className={styles.head}>
        <div className={styles.titles}>
          <h3 className={styles.name} title={place.name}>
            {place.name}
          </h3>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
        <button
          type="button"
          className={`icon-btn ${styles.star}`}
          aria-pressed={favorite}
          data-star={place.key}
          aria-label={favorite ? `Remove ${place.name} from My clocks` : `Add ${place.name} to My clocks`}
          title={favorite ? 'Remove from My clocks' : 'Add to My clocks'}
          onClick={() => onToggleFavorite(place.key)}
        >
          <Icon name="star" size={19} filled={favorite} />
        </button>
      </div>

      <button
        type="button"
        className={styles.time}
        title="Copy this time"
        aria-label={`Copy ${place.name} time: ${formatTime(t, use24h)}, ${formatLongDay(t)}`}
        onClick={copy}
      >
        <span className={styles.digits}>{digits}</span>
        {period && <span className={styles.period}>{period}</span>}
        <span className={styles.copyIcon} aria-hidden="true">
          <Icon name="copy" size={15} />
        </span>
      </button>

      <p className={styles.day}>
        {relative && <span className={styles.relative}>{relative}</span>}
        {formatDay(t)}
      </p>

      <div className={styles.meta}>
        <span className={styles.zone}>{zoneLabel(place.zone, t.offset)}</span>
        {refTime && <span className={styles.diff}>{formatDiff(t.offset - refTime.offset)}</span>}
      </div>

      <div className={styles.foot}>
        <span className={styles.status} data-status={status}>
          {AVAILABILITY_LABELS[status]}
        </span>
        {isDst(date, place.zone, t.offset) && (
          <span className={styles.badge} title="Daylight saving time is in effect">
            DST
          </span>
        )}
      </div>

      {change && changeDay && (
        <p className={styles.change}>
          Clocks go {change.to > change.from ? 'forward' : 'back'} {formatDuration(Math.abs(change.to - change.from))} on{' '}
          {formatDay(changeDay)}
        </p>
      )}
    </article>
  )
})
