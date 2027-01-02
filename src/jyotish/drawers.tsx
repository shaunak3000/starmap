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
import { useStarmap } from '../state/store.ts'
import { Section, Segmented, Toggle } from '../ui/controls.tsx'
import { FigureControls, SourcesSection } from '../ui/LayersPanel.tsx'
import { LocationControls } from '../ui/LocationControls.tsx'
import type { DrawerDef } from '../ui/Rail.tsx'
import { SearchBox } from '../ui/SearchBox.tsx'
import { ShareSection } from '../ui/ViewPanel.tsx'
import { ChartSheet } from './ChartSheet.tsx'
import { MomentInput } from './MomentInput.tsx'
import { formatMoment, useClock, useSkyMoment } from './moment.ts'

/** A decimal year as a moment, proleptic Gregorian. */
function momentOfYear(year: number): number {
  const whole = Math.floor(year)
  const date = new Date(0)
  date.setUTCFullYear(whole, 0, 1)
  const start = date.getTime()
  date.setUTCFullYear(whole + 1, 0, 1)
  return start + (year - whole) * (date.getTime() - start)
}

/** Where you stand comes first: the Lagna and the horizon both hang on it. */
function PlaceControls() {
  const resetView = useStarmap((state) => state.resetView)
  return (
    <>
      <LocationControls />
      <Section title="Looking around">
        <p className="hint">Drag to look around; the horizon stays level. Scroll or pinch to zoom.</p>
        <button type="button" className="button ghost" onClick={() => resetView()}>
          Reset the view
        </button>
      </Section>
      <ShareSection />
    </>
  )
}

function MomentControls() {
  const time = useSkyMoment()
  const ayanamsa = useStarmap((state) => state.ayanamsa)
  return (
    <>
      <Section title="Date and time">
        <MomentInput keys />
        <p className="hint">← and → step four minutes, about one degree of Lagna; hold Shift for an hour.</p>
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
  const clock = useClock()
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
        <Toggle label="Tropical zodiac" checked={state.showTropical} onChange={(value) => state.set('showTropical', value)} />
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
            on {formatMoment(time, clock, false)}.
          </p>
          <button type="button" className="button ghost" onClick={() => state.setSkyTime(momentOfYear(coincided))}>
            Go to {formatEra(coincided)}, when they coincided
          </button>
        </Section>
      )}
    </>
  )
}

/** This page's own layers: what a Jyotishi looks at, then the figures. */
function SkyLayers() {
  const state = useStarmap()
  return (
    <>
      <Section title="Show">
        <Toggle
          label="Nakshatra figures"
          checked={state.showConstellations}
          onChange={(value) => state.set('showConstellations', value)}
        />
        <Toggle label="Star names" checked={state.showLabels} onChange={(value) => state.set('showLabels', value)} />
        <Toggle label="Horizon and ground" checked={state.showHorizon} onChange={(value) => state.set('showHorizon', value)} />
      </Section>
      <Section title="Find a star">
        <SearchBox />
      </Section>
      <FigureControls />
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
  { id: 'view', label: 'Place', content: PlaceControls },
  { id: 'moment', label: 'Moment', content: MomentControls },
  { id: 'chart', label: 'Chart', content: ChartSheet, wide: true },
  { id: 'jyotish', label: 'Jyotish', content: JyotishControls },
  { id: 'layers', label: 'Layers', content: SkyLayers },
  { id: 'about', label: 'About', content: JyotishAbout },
]
