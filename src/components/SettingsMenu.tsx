import { useCallback, useId, useRef, useState } from 'react'
import { useDismiss } from '../hooks/useDismiss.ts'
import { formatTime } from '../lib/time.ts'
import { updateSettings, type Settings, type Theme } from '../store/settings.ts'
import { Icon } from './Icon.tsx'
import styles from './SettingsMenu.module.css'

const THEMES: { value: Theme; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Auto' },
]

const HOURS = Array.from({ length: 24 }, (_, h) => h)

/** Settings button and panel: clock format, theme, working hours. Changes save as they're made. */
export function SettingsMenu({ settings }: { settings: Settings }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const wrapperRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => {
    setOpen(false)
    /* Escape from inside the panel would otherwise drop focus to the page */
    if (wrapperRef.current?.contains(document.activeElement)) buttonRef.current?.focus()
  }, [])
  useDismiss(wrapperRef, open, close)

  const hourOptions = HOURS.map((h) => (
    <option key={h} value={h}>
      {formatTime({ hour: h, minute: 0 }, settings.use24h)}
    </option>
  ))

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <button
        ref={buttonRef}
        type="button"
        className="icon-btn"
        aria-label="Settings"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="settings" size={20} />
      </button>
      {open && (
        <div id={id} role="dialog" aria-label="Settings" className={styles.panel}>
          <div className={styles.section}>
            <span className={styles.label} id={`${id}-clock`}>
              Clock
            </span>
            <div className="segmented" role="group" aria-labelledby={`${id}-clock`}>
              <button type="button" aria-pressed={!settings.use24h} onClick={() => updateSettings({ use24h: false })}>
                12-hour
              </button>
              <button type="button" aria-pressed={settings.use24h} onClick={() => updateSettings({ use24h: true })}>
                24-hour
              </button>
            </div>
          </div>
          <div className={styles.section}>
            <span className={styles.label} id={`${id}-theme`}>
              Theme
            </span>
            <div className="segmented" role="group" aria-labelledby={`${id}-theme`}>
              {THEMES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  aria-pressed={settings.theme === t.value}
                  onClick={() => updateSettings({ theme: t.value })}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.section}>
            <span className={styles.label} id={`${id}-work`}>
              Working hours
            </span>
            <div className={styles.hours} role="group" aria-labelledby={`${id}-work`}>
              <select
                className="field"
                aria-label="Work starts"
                value={settings.workStart}
                onChange={(e) => updateSettings({ workStart: Number(e.target.value) })}
              >
                {hourOptions}
              </select>
              <span aria-hidden="true">–</span>
              <select
                className="field"
                aria-label="Work ends"
                value={settings.workEnd}
                onChange={(e) => updateSettings({ workEnd: Number(e.target.value) })}
              >
                {hourOptions}
              </select>
            </div>
            <p className={styles.hint}>Sets each clock’s status and the planner’s shared hours.</p>
          </div>
        </div>
      )}
    </div>
  )
}
