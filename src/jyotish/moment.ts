import { useEffect, useState } from 'react'
import { useStarmap } from '../state/store.ts'

/** The Moon moves about half an arcminute a minute, so a minute's tick is plenty. */
const CLOCK_TICK_MS = 60_000

/** The sky's moment in ms: the chosen one, or the clock ticking once a minute. */
export function useSkyMoment(): number {
  const skyTime = useStarmap((state) => state.skyTime)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (skyTime !== null) return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), CLOCK_TICK_MS)
    return () => window.clearInterval(timer)
  }, [skyTime])

  return skyTime ?? now
}

/** datetime-local wants local wall time without a zone. */
export function toLocalInput(ms: number): string {
  const date = new Date(ms)
  return new Date(ms - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

/** "Fri 1 Jan 2027, 14:05" in the viewer's own time. */
export function formatMoment(ms: number): string {
  return new Date(ms).toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
