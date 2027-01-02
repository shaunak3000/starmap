import { useEffect, useMemo, useState } from 'react'
import { type Clock, clockFor, formatWall, toInputValue } from '../lib/zoned-time.ts'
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

/** The clock times are read and written in: the place's zone, or the record's. */
export function useClock(): Clock {
  const record = useStarmap((state) => state.recordClock)
  const timeZone = useStarmap((state) => state.observerTimeZone)
  const lon = useStarmap((state) => state.observerLonDeg)
  return useMemo(() => clockFor(record, timeZone, lon), [record, timeZone, lon])
}

/** A moment as a datetime-local value on `clock`. */
export function toLocalInput(ms: number, clock: Clock): string {
  return toInputValue(clock.toWall(ms))
}

/** "Thu, 17 May 1990, 09:12" on `clock`. */
export function formatMoment(ms: number, clock: Clock, withWeekday = true): string {
  return formatWall(clock.toWall(ms), withWeekday)
}
