import { useEffect, useState } from 'react'
import { type RecordClock, BOMBAY_TIME_MINUTES, formatOffset, fromInputValue } from '../lib/zoned-time.ts'
import { useStarmap } from '../state/store.ts'
import { formatMoment, toLocalInput, useClock, useSkyMoment } from './moment.ts'

const MINUTE_MS = 60_000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

const STEPS: [string, number][] = [
  ['−1 day', -DAY_MS],
  ['−1 h', -HOUR_MS],
  ['−4 min', -4 * MINUTE_MS],
  ['+4 min', 4 * MINUTE_MS],
  ['+1 h', HOUR_MS],
  ['+1 day', DAY_MS],
]

type ClockChoice = 'zone' | 'bombay' | 'lmt' | 'custom'

function choiceOf(clock: RecordClock): ClockChoice {
  return typeof clock === 'object' ? 'custom' : clock
}

/** "+5:30" or "-4" as minutes, or null. */
function parseOffset(text: string): number | null {
  const match = /^\s*([+−-])?\s*(\d{1,2})(?::(\d{2}))?\s*$/.exec(text)
  if (!match) return null
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0)
  if (minutes > 14 * 60) return null
  return match[1] === '-' || match[1] === '−' ? -minutes : minutes
}

/**
 * The date and time field the Moment drawer and the Chart drawer share. A
 * typed time is local clock time at the place, on the clock the record was
 * kept in; the line under the field says exactly which, with its offset on
 * that date. ←/→ step four minutes (one degree of Lagna), Shift an hour.
 */
export function MomentInput({ keys = false }: { keys?: boolean }) {
  const time = useSkyMoment()
  const clock = useClock()
  const following = useStarmap((state) => state.skyTime === null)
  const place = useStarmap((state) => state.observerName)
  const record = useStarmap((state) => state.recordClock)
  const note = useStarmap((state) => state.momentNote)
  const setSkyTime = useStarmap((state) => state.setSkyTime)
  const setRecordClock = useStarmap((state) => state.setRecordClock)
  const [custom, setCustom] = useState(typeof record === 'object' ? formatOffset(record.minutes).slice(3) : '+5:30')
  const [customError, setCustomError] = useState(false)

  const enter = (ms: number) => {
    setSkyTime(ms)
    useStarmap.setState((state) => ({ reorientRequest: state.reorientRequest + 1 }))
  }

  useEffect(() => {
    if (!keys) return
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      const step = event.shiftKey ? HOUR_MS : 4 * MINUTE_MS
      setSkyTime(time + (event.key === 'ArrowLeft' ? -step : step))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [keys, time, setSkyTime])

  const where = place ? place.split(',')[0] : 'the place'
  const offset = formatOffset(clock.offsetAt(time))

  return (
    <div className="moment-input-group">
      <input
        type="datetime-local"
        className="moment-input"
        aria-label="Date and time"
        aria-describedby="moment-clock-line"
        min="0001-01-01T00:00"
        max="9999-12-31T23:59"
        value={toLocalInput(time, clock)}
        onChange={(event) => {
          const wall = fromInputValue(event.target.value)
          if (wall) enter(clock.toUtc(wall))
        }}
      />
      <p id="moment-clock-line" className="moment-clock-line">
        Local time at {where} · {clock.name(time)}, {offset} on this date
        {following ? ' · following the clock' : ''}
      </p>
      {note && <p className="moment-note">{note}</p>}

      <div className="moment-steps" role="group" aria-label="Step the time">
        {STEPS.map(([label, ms]) => (
          <button key={label} type="button" className="button ghost" onClick={() => setSkyTime(time + ms)}>
            {label}
          </button>
        ))}
      </div>
      <button type="button" className="button ghost" disabled={following} onClick={() => setSkyTime(null)}>
        Now ({formatMoment(Date.now(), clock, false)})
      </button>

      <label className="moment-record">
        <span>Clock the time was recorded in</span>
        <select
          value={choiceOf(record)}
          onChange={(event) => {
            const choice = event.target.value as ClockChoice
            if (choice === 'custom') {
              const minutes = parseOffset(custom)
              setRecordClock({ minutes: minutes ?? 330 })
            } else {
              setRecordClock(choice)
            }
          }}
        >
          <option value="zone">The place’s own time zone</option>
          <option value="bombay">Bombay Time, {formatOffset(BOMBAY_TIME_MINUTES)} (Bombay, Pune until 1955)</option>
          <option value="lmt">Local mean time at the place</option>
          <option value="custom">Another offset…</option>
        </select>
      </label>
      {choiceOf(record) === 'custom' && (
        <label className="moment-record">
          <span>Offset from UTC, as hours:minutes</span>
          <input
            className="moment-offset"
            inputMode="text"
            value={custom}
            aria-invalid={customError}
            onChange={(event) => {
              setCustom(event.target.value)
              const minutes = parseOffset(event.target.value)
              setCustomError(minutes === null)
              if (minutes !== null) setRecordClock({ minutes })
            }}
          />
          {customError && <span className="moment-error">Write it like +5:30 or −4:00.</span>}
        </label>
      )}
    </div>
  )
}
