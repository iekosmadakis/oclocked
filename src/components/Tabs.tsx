import { useRef, type KeyboardEvent } from 'react'
import { Icon, type IconName } from './Icon.tsx'
import styles from './Tabs.module.css'

export type Tab = 'clocks' | 'world' | 'planner'

export const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'clocks', label: 'My clocks', icon: 'star' },
  { id: 'world', label: 'World', icon: 'globe' },
  { id: 'planner', label: 'Planner', icon: 'calendar' },
]

export const PANEL_ID = 'view-panel'

interface TabsProps {
  active: Tab
  onChange: (tab: Tab) => void
  counts: Partial<Record<Tab, number>>
}

/** View switcher (tablist): arrow keys, Home and End move between tabs. */
export function Tabs({ active, onChange, counts }: TabsProps) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const target =
      e.key === 'ArrowRight' ? index + 1
      : e.key === 'ArrowLeft' ? index - 1
      : e.key === 'Home' ? 0
      : e.key === 'End' ? TABS.length - 1
      : null
    if (target === null) return
    e.preventDefault()
    const next = (target + TABS.length) % TABS.length
    onChange(TABS[next].id)
    buttons.current[next]?.focus()
  }

  return (
    <div role="tablist" aria-label="Views" className={styles.tabs}>
      {TABS.map((tab, i) => {
        const selected = tab.id === active
        const count = counts[tab.id]
        return (
          <button
            key={tab.id}
            ref={(el) => {
              buttons.current[i] = el
            }}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={selected}
            aria-controls={PANEL_ID}
            tabIndex={selected ? 0 : -1}
            className={styles.tab}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            <Icon name={tab.icon} size={17} />
            {tab.label}
            {count ? <span className={styles.count}>{count}</span> : null}
          </button>
        )
      })}
    </div>
  )
}
