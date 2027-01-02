/**
 * Clock time at a place, with that place's own time-zone history.
 *
 * A birth time is written in local clock time at the birthplace, whatever
 * zone the person reading it is in, and offsets have changed over the years
 * (India's settled on +5:30 only in the 1940s; before standard time, places
 * kept local mean time). The browser's IANA database knows that history, so
 * conversion goes through Intl rather than a fixed offset.
 */

export interface WallTime {
  year: number
  /** 1-12. */
  month: number
  day: number
  hour: number
  minute: number
}

const formatters = new Map<string, Intl.DateTimeFormat>()

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      era: 'short',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
    formatters.set(timeZone, formatter)
  }
  return formatter
}

/** Whether the browser knows this IANA zone. */
export function isTimeZone(timeZone: string): boolean {
  try {
    formatterFor(timeZone)
    return true
  } catch {
    return false
  }
}

/** UTC ms for a wall time, without Date.UTC's habit of reading years 0-99 as 1900-1999. */
export function utcMs({ year, month, day, hour, minute }: WallTime, second = 0): number {
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  date.setUTCHours(hour, minute, second, 0)
  return date.getTime()
}

/** The wall clock at `timeZone` for a moment. */
export function wallTimeAt(ms: number, timeZone: string): WallTime & { second: number } {
  const parts = Object.fromEntries(formatterFor(timeZone).formatToParts(new Date(ms)).map((p) => [p.type, p.value]))
  const year = Number(parts.year) * (parts.era === 'BC' ? -1 : 1) + (parts.era === 'BC' ? 1 : 0)
  return {
    year,
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  }
}

/** Minutes the zone is ahead of UTC at a moment (330 for India today). */
export function offsetMinutes(ms: number, timeZone: string): number {
  const wall = wallTimeAt(ms, timeZone)
  return Math.round((utcMs(wall, wall.second) - ms) / 60_000)
}

/**
 * The moment a wall time names at a place. Two passes settle the offset;
 * a time skipped by a clock change comes out an hour later, as clocks do.
 */
export function zonedToUtc(wall: WallTime, timeZone: string): number {
  const guess = utcMs(wall)
  let ms = guess - offsetMinutes(guess, timeZone) * 60_000
  ms = guess - offsetMinutes(ms, timeZone) * 60_000
  return ms
}

/** "UTC+5:30", "UTC−4", "UTC+5:53" (local mean time is not a whole quarter). */
export function formatOffset(minutes: number): string {
  const sign = minutes < 0 ? '−' : '+'
  const abs = Math.abs(minutes)
  const hours = Math.floor(abs / 60)
  const rest = abs % 60
  return `UTC${sign}${hours}${rest ? `:${String(rest).padStart(2, '0')}` : ''}`
}

/** A wall time as a datetime-local input value. */
export function toInputValue(wall: WallTime): string {
  const pad = (n: number, width = 2) => String(n).padStart(width, '0')
  return `${pad(wall.year, 4)}-${pad(wall.month)}-${pad(wall.day)}T${pad(wall.hour)}:${pad(wall.minute)}`
}

/** A datetime-local input value as a wall time, or null if it is not one. */
export function fromInputValue(value: string): WallTime | null {
  const match = /^(\d{4,})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value)
  if (!match) return null
  const [year, month, day, hour, minute] = match.slice(1).map(Number)
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null
  return { year, month, day, hour, minute }
}

/**
 * The clock a time was written in. Usually the place's own zone, but old
 * records were not always kept in it: Bombay and Pune kept Bombay Time,
 * UTC+4:51, until 1955, which the zone database folds into IST; some
 * astrologers work in local mean time. Without this a 39-minute difference
 * moves the Lagna by about 10°.
 */
export type RecordClock = 'zone' | 'bombay' | 'lmt' | { minutes: number }

export const BOMBAY_TIME_MINUTES = 4 * 60 + 51

export interface Clock {
  /** Minutes ahead of UTC at a moment. */
  offsetAt(ms: number): number
  toWall(ms: number): WallTime & { second: number }
  toUtc(wall: WallTime): number
  /** "India Standard Time", "Bombay Time", "Local mean time". */
  name(ms: number): string
}

function fixedClock(minutes: number, label: string): Clock {
  return {
    offsetAt: () => minutes,
    toWall: (ms) => wallTimeAt(ms + minutes * 60_000, 'UTC'),
    toUtc: (wall) => utcMs(wall) - minutes * 60_000,
    name: () => label,
  }
}

export function clockFor(record: RecordClock, timeZone: string, lonDeg: number): Clock {
  if (record === 'bombay') return fixedClock(BOMBAY_TIME_MINUTES, 'Bombay Time')
  // Local mean time: four minutes of clock for every degree east.
  if (record === 'lmt') return fixedClock(Math.round(lonDeg * 4), 'Local mean time')
  if (typeof record === 'object') return fixedClock(record.minutes, 'Offset from the record')
  return {
    offsetAt: (ms) => offsetMinutes(ms, timeZone),
    toWall: (ms) => wallTimeAt(ms, timeZone),
    toUtc: (wall) => zonedToUtc(wall, timeZone),
    name: (ms) => {
      try {
        const part = new Intl.DateTimeFormat('en', { timeZone, timeZoneName: 'long' })
          .formatToParts(new Date(ms))
          .find((p) => p.type === 'timeZoneName')
        return part?.value ?? timeZone
      } catch {
        return timeZone
      }
    },
  }
}

/** "Thu, 17 May 1990, 09:12" for a wall time, whatever clock it came from. */
export function formatWall(wall: WallTime, withWeekday = true): string {
  return new Date(utcMs(wall)).toLocaleString('en-GB', {
    timeZone: 'UTC',
    ...(withWeekday ? { weekday: 'short' } : {}),
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** "17 May 1990". */
export function formatWallDate(wall: WallTime): string {
  return new Date(utcMs(wall)).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
}
