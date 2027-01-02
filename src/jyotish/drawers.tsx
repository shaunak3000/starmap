import {
  AYANAMSA_SYSTEMS,
  type AyanamsaSystem,
  ayanamsaDeg,
  coincidenceYear,
  decimalYear,
  formatDegrees,
  formatEra,
  wrapDegrees,
} from '../lib/jyotish.ts'
import { formatOffset, fromInputValue, offsetMinutes, zonedToUtc } from '../lib/zoned-time.ts'
import { useStarmap } from '../state/store.ts'
import { Section, Segmented, Toggle } from '../ui/controls.tsx'
import { FigureControls, LayerControls, SourcesSection } from '../ui/LayersPanel.tsx'
import type { DrawerDef } from '../ui/Rail.tsx'
import { LocationControls, ShareSection, ViewpointSection } from '../ui/ViewPanel.tsx'
import { ChartSheet } from './ChartSheet.tsx'
import { formatMoment, toLocalInput, useSkyMoment } from './moment.ts'

const HOUR_MS = 3_600_000
const DAY_MS = 24 * HOUR_MS

/** A decimal year as a moment, proleptic Gregorian. */
function momentOfYear(year: number): number {
  const whole = Math.floor(year)
  const start = Date.UTC(whole, 0, 1)
  const end = Date.UTC(whole + 1, 0, 1)
  return start + (year - whole) * (end - start)
}

function SkyControls() {
  return (
    <>
      <ViewpointSection />
      <LocationControls />
      <ShareSection />
    </>
  )
}

/** One date and time for everything on the page: horizon, grahas and stars. */
function MomentControls() {
  const time = useSkyMoment()
  const following = useStarmap((state) => state.skyTime === null)
  const ayanamsa = useStarmap((state) => state.ayanamsa)
  const setSkyTime = useStarmap((state) => state.setSkyTime)
  const timeZone = useStarmap((state) => state.observerTimeZone)
  const place = useStarmap((state) => state.observerName)

  const steps: [string, number][] = [
    ['−1 day', -DAY_MS],
    ['−1 hour', -HOUR_MS],
    ['+1 hour', HOUR_MS],
    ['+1 day', DAY_MS],
  ]

  return (
    <>
      <Section title="Date and time">
        <input
          type="datetime-local"
          className="moment-input"
          aria-label="Date and time"
          min="0001-01-01T00:00"
          max="9999-12-31T23:59"
          value={toLocalInput(time, timeZone)}
          onChange={(event) => {
            const wall = fromInputValue(event.target.value)
            if (wall) setSkyTime(zonedToUtc(wall, timeZone))
          }}
        />
        <div className="button-row">
          {steps.map(([label, ms]) => (
            <button key={label} type="button" className="button ghost" onClick={() => setSkyTime(time + ms)}>
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="button ghost" disabled={following} onClick={() => setSkyTime(null)}>
          Now
        </button>
        <p className="hint">
          Local clock time {place ? `at ${place.split(',')[0]}` : 'where you stand'} ({timeZone.replace(/_/g, ' ')},{' '}
          {formatOffset(offsetMinutes(time, timeZone))} on this date
          {following ? '; following the clock now' : ''}). Change the place in Sky. The horizon, the grahas and
          the stars all show this moment.
        </p>
      </Section>
      <Section title="Ayanamsa on this date">
        <p className="moment-value">
          {AYANAMSA_SYSTEMS[ayanamsa].label} {formatDegrees(wrapDegrees(ayanamsaDeg(ayanamsa, decimalYear(new Date(time)))))}
        </p>
      </Section>
    </>
  )
}

/** The ayanamsa, the Jyotish layers, and the precession explainer. */
function JyotishControls() {
  const state = useStarmap()
  const time = useSkyMoment()
  const coincided = coincidenceYear(state.ayanamsa)

  return (
    <>
      <Section title="Ayanamsa">
        <Segmented<AyanamsaSystem>
          value={state.ayanamsa}
          options={(Object.keys(AYANAMSA_SYSTEMS) as AyanamsaSystem[]).map((id) => ({
            value: id,
            label: AYANAMSA_SYSTEMS[id].label,
            title: AYANAMSA_SYSTEMS[id].note,
          }))}
          onChange={(value) => state.set('ayanamsa', value)}
        />
        <p className="hint">{AYANAMSA_SYSTEMS[state.ayanamsa].note}</p>
      </Section>

      <Section title="On the sky">
        <Toggle label="Sidereal zodiac" checked={state.showZodiac} onChange={(value) => state.set('showZodiac', value)} />
        <Toggle label="Grahas" checked={state.showGrahas} onChange={(value) => state.set('showGrahas', value)} />
        <Toggle
          label="Tropical zodiac"
          checked={state.showTropical}
          onChange={(value) => state.set('showTropical', value)}
        />
        <p className="hint">
          Rashis are drawn above the ecliptic and nakshatras below it, with padas as ticks. The tropical zodiac,
          in blue, counts from the March equinox instead.
        </p>
      </Section>

      {state.showTropical && (
        <Section title="Precession">
          <p className="hint">
            The March equinox slides west about 1° every 72 years, so the two zodiacs drift apart. The blue arc
            between them is the ayanamsa: {formatDegrees(wrapDegrees(ayanamsaDeg(state.ayanamsa, decimalYear(new Date(time)))))}{' '}
            on {formatMoment(time, state.observerTimeZone)}.
          </p>
          <button type="button" className="button ghost" onClick={() => state.setSkyTime(momentOfYear(coincided))}>
            Go to {formatEra(coincided)}, when they coincided
          </button>
        </Section>
      )}
    </>
  )
}

function JyotishAbout() {
  return (
    <>
      <div className="brand">
        <span className="brand-name">starmap</span>
        <span className="brand-sub">Jyotish sky</span>
      </div>
      <p className="credit">
        The real sky for a place and a moment, with the 27 nakshatras, the sidereal zodiac and the nine grahas.
        It shows where things are and makes no predictions. Grahas are computed with astronomy-engine (MIT);
        Lahiri is 23°51′11″ at J2000, as the Swiss Ephemeris gives it.
      </p>
      <a className="page-link" href={import.meta.env.BASE_URL}>
        ← The 3D star map
      </a>
      <SourcesSection />
    </>
  )
}

export const JYOTISH_DRAWERS: DrawerDef[] = [
  { id: 'view', label: 'Sky', content: SkyControls },
  { id: 'moment', label: 'Moment', content: MomentControls },
  { id: 'jyotish', label: 'Jyotish', content: JyotishControls },
  { id: 'chart', label: 'Chart', content: ChartSheet, wide: true },
  { id: 'layers', label: 'Layers', content: LayerControls },
  { id: 'figures', label: 'Figures', content: FigureControls },
  { id: 'about', label: 'About', content: JyotishAbout },
]
