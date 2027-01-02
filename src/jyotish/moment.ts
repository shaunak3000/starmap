import { useEffect, useState } from 'react'
import { toInputValue, wallTimeAt } from '../lib/zoned-time.ts'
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

/** A moment as a datetime-local value, in the clock of `timeZone`. */
export function toLocalInput(ms: number, timeZone: string): string {
  return toInputValue(wallTimeAt(ms, timeZone))
}

/** "Fri 1 Jan 2027, 18:05" on the clock of `timeZone`. */
export function formatMoment(ms: number, timeZone: string): string {
  return new Date(ms).toLocaleString(undefined, {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
