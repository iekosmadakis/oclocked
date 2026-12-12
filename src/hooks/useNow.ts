import { useEffect, useState } from 'react'

/**
 * The current time, refreshed just after each minute (or second) starts so displays turn over with
 * the clock. Paused while the page is hidden, and refreshed the moment it's shown again.
 */
export function useNow(unit: 'minute' | 'second' = 'minute'): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const period = unit === 'second' ? 1000 : 60_000
    let timer: ReturnType<typeof setTimeout> | undefined
    const tick = () => {
      const date = new Date()
      setNow(date)
      timer = setTimeout(tick, period - (date.getTime() % period) + 15)
    }
    const onVisibilityChange = () => {
      clearTimeout(timer)
      if (!document.hidden) tick()
    }
    tick()
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [unit])
  return now
}
