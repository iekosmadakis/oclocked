import { useState, useMemo } from 'react'
import {
  TZ_ABBREVIATIONS,
  abbreviationLabel,
  convertTime,
  isValidTimezone,
  parseTime12h,
  parseTime24h,
} from '../utils/timezone'
import styles from './TimezoneConverter.module.css'

interface TimezoneConverterProps {
  use24h: boolean
}

const ABBR_ENTRIES = Object.entries(TZ_ABBREVIATIONS)

function currentHM(): { hour: number; minute: number } {
  const now = new Date()
  return { hour: now.getHours(), minute: now.getMinutes() }
}

function toHHMM(h: number, m: number): string {
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`
}

function to12h(h: number, m: number): string {
  const period = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 || 12
  return `${h12}:${m.toString().padStart(2, '0')} ${period}`
}

/** Compact timezone converter with a dedicated time input. */
export function TimezoneConverter({ use24h }: TimezoneConverterProps) {
  const [fromTz, setFromTz] = useState('UTC')
  const [toTz, setToTz] = useState('EST')
  const [hm, setHm] = useState(currentHM)
  /* Raw 12h text while editing, so partial input like "9:3" isn't reset to the last valid time */
  const [draft12h, setDraft12h] = useState<string | null>(null)
  /* While the draft doesn't parse, show no result rather than the previous time's */
  const draftInvalid = draft12h !== null && parseTime12h(draft12h) === null

  /* Labels follow the zones' current time: EST in winter, EDT in summer (conversion uses today's offsets) */
  const now = new Date()
  const fromIana = TZ_ABBREVIATIONS[fromTz] ?? fromTz
  const toIana = TZ_ABBREVIATIONS[toTz] ?? toTz

  const { hour, minute } = hm

  const result = useMemo(() => {
    if (draftInvalid || isNaN(hour) || isNaN(minute)) return '--:--'
    if (!isValidTimezone(fromIana) || !isValidTimezone(toIana)) return '--:--'
    return convertTime(hour, minute, fromIana, toIana, use24h)
  }, [draftInvalid, hour, minute, fromIana, toIana, use24h])

  const handleSwap = () => {
    setFromTz(toTz)
    setToTz(fromTz)
  }

  return (
    <div className={styles.converter}>
      <div className={styles.header}>
        <span className={styles.title}>Convert</span>
      </div>
      <div className={styles.timeRow}>
        <label className={styles.label}>Time</label>
        <div className={styles.timeInputWrap}>
          {use24h ? (
            <input
              type="time"
              className={styles.timeInput}
              value={toHHMM(hour, minute)}
              onChange={(e) => {
                const parsed = parseTime24h(e.target.value)
                if (parsed) setHm(parsed)
              }}
            />
          ) : (
            <input
              type="text"
              className={styles.timeInput}
              value={draft12h ?? to12h(hour, minute)}
              onChange={(e) => {
                setDraft12h(e.target.value)
                const parsed = parseTime12h(e.target.value)
                if (parsed) setHm(parsed)
              }}
              onBlur={() => setDraft12h(null)}
              placeholder="h:mm AM/PM"
            />
          )}
        </div>
      </div>
      <div className={styles.row}>
        <div className={styles.field}>
          <label className={styles.label}>From</label>
          <select
            className={styles.select}
            value={fromTz}
            onChange={(e) => setFromTz(e.target.value)}
          >
            {ABBR_ENTRIES.map(([abbr, iana]) => (
              <option key={`from-${abbr}`} value={abbr}>
                {abbreviationLabel(abbr, now)} — {iana.split('/').pop()?.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </div>
        <button type="button" className={styles.swap} onClick={handleSwap} aria-label="Swap timezones">
          ⇄
        </button>
        <div className={styles.field}>
          <label className={styles.label}>To</label>
          <select
            className={styles.select}
            value={toTz}
            onChange={(e) => setToTz(e.target.value)}
          >
            {ABBR_ENTRIES.map(([abbr, iana]) => (
              <option key={`to-${abbr}`} value={abbr}>
                {abbreviationLabel(abbr, now)} — {iana.split('/').pop()?.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className={styles.result}>
        <span className={styles.resultTime}>{result}</span>
        <span className={styles.resultLabel}>
          {abbreviationLabel(fromTz, now)} → {abbreviationLabel(toTz, now)}
        </span>
      </div>
    </div>
  )
}
