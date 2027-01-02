import { describe, expect, it } from 'vitest'
import {
  BOMBAY_TIME_MINUTES,
  clockFor,
  formatOffset,
  formatWall,
  fromInputValue,
  offsetMinutes,
  toInputValue,
  wallTimeAt,
  zonedToUtc,
} from './zoned-time.ts'

describe('zoned time', () => {
  it('reads an Indian birth time as IST', () => {
    const ms = zonedToUtc({ year: 1990, month: 5, day: 17, hour: 9, minute: 12 }, 'Asia/Kolkata')
    expect(new Date(ms).toISOString()).toBe('1990-05-17T03:42:00.000Z')
    expect(formatOffset(offsetMinutes(ms, 'Asia/Kolkata'))).toBe('UTC+5:30')
  })

  it('follows daylight saving where a place keeps it', () => {
    const winter = zonedToUtc({ year: 2026, month: 1, day: 15, hour: 12, minute: 0 }, 'America/New_York')
    const summer = zonedToUtc({ year: 2026, month: 7, day: 15, hour: 12, minute: 0 }, 'America/New_York')
    expect(new Date(winter).getUTCHours()).toBe(17)
    expect(new Date(summer).getUTCHours()).toBe(16)
  })

  it('round-trips through the wall clock, including before the year 100', () => {
    for (const wall of [
      { year: 2027, month: 1, day: 1, hour: 18, minute: 5 },
      { year: 292, month: 3, day: 21, hour: 12, minute: 0 },
      { year: 45, month: 6, day: 30, hour: 4, minute: 30 },
    ]) {
      const ms = zonedToUtc(wall, 'Asia/Kolkata')
      const back = wallTimeAt(ms, 'Asia/Kolkata')
      expect({ ...back, second: undefined }).toEqual({ ...wall, second: undefined })
    }
  })

  it('uses local mean time before standard time existed', () => {
    // Kolkata kept about UTC+5:53 before standard time.
    const offset = offsetMinutes(Date.UTC(1850, 0, 1), 'Asia/Kolkata')
    expect(offset).toBeGreaterThan(5 * 60 + 30)
    expect(offset).toBeLessThan(6 * 60 + 30)
  })

  it('formats and parses input values', () => {
    const wall = { year: 292, month: 3, day: 21, hour: 7, minute: 5 }
    expect(toInputValue(wall)).toBe('0292-03-21T07:05')
    expect(fromInputValue('0292-03-21T07:05')).toEqual(wall)
    expect(fromInputValue('not a date')).toBeNull()
    expect(formatOffset(-240)).toBe('UTC−4')
  })
})

describe('record clocks', () => {
  const wall = { year: 1950, month: 3, day: 4, hour: 6, minute: 30 }

  it('reads a time on Bombay Time, 39 minutes behind IST', () => {
    const ist = clockFor('zone', 'Asia/Kolkata', 73.86).toUtc(wall)
    const bombay = clockFor('bombay', 'Asia/Kolkata', 73.86).toUtc(wall)
    expect((bombay - ist) / 60_000).toBe(330 - BOMBAY_TIME_MINUTES)
    expect(formatOffset(BOMBAY_TIME_MINUTES)).toBe('UTC+4:51')
  })

  it('reads local mean time from the longitude', () => {
    const lmt = clockFor('lmt', 'Asia/Kolkata', 73.86)
    expect(lmt.offsetAt(0)).toBe(295)
    expect(lmt.toWall(lmt.toUtc(wall))).toMatchObject(wall)
  })

  it('names the clock in words', () => {
    expect(clockFor('zone', 'Asia/Kolkata', 0).name(Date.UTC(1990, 0, 1))).toBe('India Standard Time')
    expect(clockFor({ minutes: 300 }, 'UTC', 0).name(0)).toBe('Offset from the record')
  })

  it('formats a wall time without a zone shifting it', () => {
    expect(formatWall(wall, false)).toBe('4 Mar 1950, 06:30')
  })
})
