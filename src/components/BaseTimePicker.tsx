import { useState } from 'react'
import { parseTime12h, parseTime24h } from '../utils/timezone'
import styles from './BaseTimePicker.module.css'

function fmtDate(d: Date): string {
  return d.toLocaleDateString('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' })
}

function fmtTime(d: Date, use24h: boolean): string {
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: !use24h,
  })
}

function fmtDateTime(d: Date, use24h: boolean): string {
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: !use24h,
  })
}

interface BaseTimePickerProps {
  baseTime: Date
  onBaseTimeChange: (date: Date, isLive: boolean) => void
  use24h: boolean
  isLive?: boolean
}

/** Date/time picker for setting the base comparison time. */
export function BaseTimePicker({
  baseTime,
  onBaseTimeChange,
  use24h,
  isLive = true,
}: BaseTimePickerProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [dateStr, setDateStr] = useState(() => fmtDate(baseTime))
  const [timeStr, setTimeStr] = useState(() => fmtTime(baseTime, use24h))
  const [invalid, setInvalid] = useState({ date: false, time: false })

  /* Fill the fields once on open; re-syncing on every baseTime change would wipe typing on each live tick */
  const handleToggle = () => {
    if (!isExpanded) {
      setDateStr(fmtDate(baseTime))
      setTimeStr(fmtTime(baseTime, use24h))
      setInvalid({ date: false, time: false })
    }
    setIsExpanded(!isExpanded)
  }

  const handleUseNow = () => {
    onBaseTimeChange(new Date(), true)
    setIsExpanded(false)
  }

  const handleApply = () => {
    const [y, m, day] = dateStr.split('-').map(Number)
    const time = use24h ? parseTime24h(timeStr) : parseTime12h(timeStr)
    const date = new Date(y, m - 1, day, time?.hour ?? 0, time?.minute ?? 0, 0, 0)
    /* Invalid input is flagged and keeps the picker open instead of silently applying midnight */
    if (isNaN(date.getTime()) || !time) {
      setInvalid({ date: isNaN(date.getTime()), time: !time })
      return
    }
    onBaseTimeChange(date, false)
    setIsExpanded(false)
  }

  return (
    <div className={styles.wrapper}>
      <button
        type="button"
        className={styles.trigger}
        onClick={handleToggle}
        aria-expanded={isExpanded}
      >
        <span className={styles.label}>Base time</span>
        <span className={styles.value}>
          {isLive ? (
            <>Now · {fmtTime(baseTime, use24h)}</>
          ) : (
            fmtDateTime(baseTime, use24h)
          )}
        </span>
      </button>
      {isExpanded && (
        <>
          <div
            className={styles.backdrop}
            onClick={() => setIsExpanded(false)}
            aria-hidden
          />
          <div className={styles.dropdown}>
            <div className={styles.row}>
              <input
                type="date"
                value={dateStr}
                onChange={(e) => {
                  setDateStr(e.target.value)
                  setInvalid((v) => ({ ...v, date: false }))
                }}
                aria-label="Date"
                aria-invalid={invalid.date}
                className={styles.input}
              />
              <input
                type={use24h ? 'time' : 'text'}
                value={timeStr}
                onChange={(e) => {
                  setTimeStr(e.target.value)
                  setInvalid((v) => ({ ...v, time: false }))
                }}
                aria-label="Time"
                aria-invalid={invalid.time}
                placeholder={use24h ? undefined : 'h:mm am/pm'}
                className={styles.input}
              />
            </div>
            <div className={styles.actions}>
              <button type="button" onClick={handleUseNow} className={styles.btn}>
                Use now
              </button>
              <button type="button" onClick={handleApply} className={styles.btnPrimary}>
                Apply
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
