import { describe, expect, it } from 'vitest'
import { zonedToUtc } from '../lib/zoned-time.ts'
import { useStarmap } from './store.ts'

const birth = { year: 1990, month: 5, day: 17, hour: 9, minute: 12 }

describe('the sky moment across place and clock changes', () => {
  it('keeps a typed birth time as local time when the place changes zone', () => {
    const store = useStarmap.getState()
    store.setObserver(41.88, -87.63, { name: 'Chicago', timeZone: 'America/Chicago' })
    store.setSkyTime(zonedToUtc(birth, 'America/Chicago'))
    useStarmap.getState().setObserver(18.52, 73.86, { name: 'Pune', timeZone: 'Asia/Kolkata' })
    const after = useStarmap.getState()
    expect(new Date(after.skyTime!).toISOString()).toBe('1990-05-17T03:42:00.000Z')
    expect(after.momentNote).toBe('Kept 09:12 as the local time.')
  })

  it('keeps it too when the record clock changes to Bombay Time', () => {
    useStarmap.getState().setRecordClock('bombay')
    expect(new Date(useStarmap.getState().skyTime!).toISOString()).toBe('1990-05-17T04:21:00.000Z')
    useStarmap.getState().setRecordClock('zone')
  })

  it('leaves a clock-following moment alone', () => {
    useStarmap.getState().setSkyTime(null)
    useStarmap.getState().setObserver(51.5, -0.13, { timeZone: 'Europe/London' })
    expect(useStarmap.getState().skyTime).toBeNull()
  })
})
