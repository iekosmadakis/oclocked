import { memo, useState, useCallback, useRef } from 'react'
import type { TimezoneItem } from '../types/timezone'
import {
  getTimeInTimezone,
  getDateInTimezone,
  getUtcOffset,
  getTimeDiffHours,
  getTimezoneAbbr,
  isDaytime,
  isDst,
} from '../utils/timezone'
import styles from './TimezoneCard.module.css'

interface TimezoneCardProps {
  item: TimezoneItem
  baseTime: Date
  use24h: boolean
  userDate: string
  userTimezone: string
  isFavorite: boolean
  onToggleFavorite: () => void
}

function formatDiff(hours: number): string {
  if (hours === 0) return 'same'
  const sign = hours > 0 ? '+' : ''
  return Number.isInteger(hours) ? `${sign}${hours}h` : `${sign}${hours.toFixed(1)}h`
}

function diffClass(hours: number): string {
  if (hours === 0) return styles.diffSame
  return hours > 0 ? styles.diffAhead : styles.diffBehind
}

/** Card displaying a single timezone with time, offset, diff, and favorite toggle. */
export const TimezoneCard = memo(function TimezoneCard({
  item,
  baseTime,
  use24h,
  userDate,
  userTimezone,
  isFavorite,
  onToggleFavorite,
}: TimezoneCardProps) {
  const [copyStatus, setCopyStatus] = useState<'copied' | 'failed' | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const time = getTimeInTimezone(baseTime, item.id, use24h)
  const date = getDateInTimezone(baseTime, item.id)
  const offset = getUtcOffset(baseTime, item.id)
  const day = isDaytime(baseTime, item.id)
  const dst = isDst(baseTime, item.id)
  const diffHours = getTimeDiffHours(baseTime, item.id, userTimezone)
  const showDate = date !== userDate

  const handleCopyTime = useCallback((e: React.MouseEvent | React.KeyboardEvent) => {
    const abbr = getTimezoneAbbr(baseTime, item.id)
    const text = e.shiftKey
      ? `${getTimeInTimezone(baseTime, item.id, true)} ${offset} (${date})`
      : `${time} ${abbr} (${date})`
    const flash = (status: 'copied' | 'failed') => {
      if (timerRef.current) clearTimeout(timerRef.current)
      setCopyStatus(status)
      timerRef.current = setTimeout(() => setCopyStatus(null), 1200)
    }
    /* The Clipboard API is missing on insecure origins and rejects when permission is denied */
    if (!navigator.clipboard) {
      flash('failed')
      return
    }
    navigator.clipboard.writeText(text).then(() => flash('copied'), () => flash('failed'))
  }, [baseTime, item.id, use24h, time, date, offset])

  return (
    <article className={styles.card} data-timezone={item.id}>
      <div className={styles.header}>
        <h3 className={styles.city}>{item.city}</h3>
        <button
          type="button"
          className={`${styles.fav} ${isFavorite ? styles.favActive : ''}`}
          onClick={onToggleFavorite}
          aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
        >
          {isFavorite ? '★' : '☆'}
        </button>
      </div>
      <div
        className={`${styles.time} ${styles.timeCopyable}`}
        onClick={handleCopyTime}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            handleCopyTime(e)
          }
        }}
        title="Click to copy · Shift+click for UTC format"
        role="button"
        tabIndex={0}
      >
        {copyStatus === 'copied' ? 'Copied!' : copyStatus === 'failed' ? 'Copy failed' : time}
      </div>
      <div className={styles.meta}>
        <span className={styles.offset}>{offset}</span>
        {diffHours !== null && (
          <span className={`${styles.diff} ${diffClass(diffHours)}`}>
            {formatDiff(diffHours)}
          </span>
        )}
        {dst && <span className={styles.dst}>DST</span>}
      </div>
      <div className={styles.footer}>
        <span className={styles.dayNight} title={day ? 'Day' : 'Night'} aria-hidden>
          {day ? '☀' : '☽'}
        </span>
        <span className={styles.tzId} title={item.id}>{item.id}</span>
        {showDate && <span className={styles.date}>{date}</span>}
      </div>
    </article>
  )
})
