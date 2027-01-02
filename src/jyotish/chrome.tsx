import { useEffect, useRef, useState } from 'react'
import { AYANAMSA_SYSTEMS, ayanamsaDeg, decimalYear, formatDegrees } from '../lib/jyotish.ts'
import { zenithInCatalogue } from '../lib/orientation.ts'
import { describePlace, loadPlaces } from '../lib/places.ts'
import { useStarmap } from '../state/store.ts'
import { formatMoment, useClock, useSkyMoment } from './moment.ts'

type GrahaModule = typeof import('../lib/grahas.ts')

/** The place as a short label: "Pune, Maharashtra". */
function shortPlace(name: string | null): string | null {
  return name ? name.split(',').slice(0, 2).join(',') : null
}

/**
 * The Jyotish page's top bar: the two things every chart hangs on, each
 * opening the drawer that changes it, and the way to the chart.
 */
export function JyotishBar() {
  const place = useStarmap((state) => state.observerName)
  const chosen = useStarmap((state) => state.observerSet)
  const set = useStarmap((state) => state.set)
  const time = useSkyMoment()
  const clock = useClock()

  return (
    <div className="jyotish-bar panel" role="group" aria-label="Place and moment">
      <button type="button" className={`jyotish-bar-item${chosen ? '' : ' is-guess'}`} onClick={() => set('openDrawer', 'view')}>
        <span className="jyotish-bar-label">Place</span>
        <span className="jyotish-bar-value">{chosen ? shortPlace(place) ?? 'Your coordinates' : 'Choose a place'}</span>
      </button>
      <button type="button" className="jyotish-bar-item" onClick={() => set('openDrawer', 'moment')}>
        <span className="jyotish-bar-label">Date and time</span>
        <span className="jyotish-bar-value">{formatMoment(time, clock)}</span>
      </button>
      <button type="button" className="button jyotish-bar-chart" onClick={() => set('openDrawer', 'chart')}>
        Make chart
      </button>
    </div>
  )
}

/** The line along the bottom: where, when, and which ayanamsa, instead of star-map telemetry. */
export function JyotishHud() {
  const place = useStarmap((state) => state.observerName)
  const chosen = useStarmap((state) => state.observerSet)
  const ayanamsa = useStarmap((state) => state.ayanamsa)
  const time = useSkyMoment()
  const clock = useClock()
  return (
    <div className="hud jyotish-hud" aria-live="polite">
      <div>
        {chosen ? shortPlace(place) ?? 'Your coordinates' : 'A guessed place'} · {formatMoment(time, clock)}, {clock.name(time)} ·{' '}
        {AYANAMSA_SYSTEMS[ayanamsa].label} {formatDegrees(ayanamsaDeg(ayanamsa, decimalYear(new Date(time))), false)}
      </div>
    </div>
  )
}

const INTRO_KEY = 'starmap.jyotish.intro'

function introSeen(): boolean {
  try {
    return window.localStorage.getItem(INTRO_KEY) === 'seen'
  } catch {
    return false
  }
}

/** Shown once: what the page is, and the three steps to a chart. */
export function JyotishIntro() {
  const [open, setOpen] = useState(() => !introSeen())
  const set = useStarmap((state) => state.set)
  if (!open) return null

  const dismiss = () => {
    setOpen(false)
    try {
      window.localStorage.setItem(INTRO_KEY, 'seen')
    } catch {
      // Shown again next time; harmless.
    }
  }
  const step = (drawer: 'view' | 'moment' | 'chart') => {
    set('openDrawer', drawer)
    dismiss()
  }

  return (
    <aside className="jyotish-intro panel" aria-label="Getting started">
      <p>The real sky over a place at a moment, with the nakshatras, the rashis and the grahas.</p>
      <ol>
        <li>
          <button type="button" className="text-button" onClick={() => step('view')}>
            Choose the place
          </button>
        </li>
        <li>
          <button type="button" className="text-button" onClick={() => step('moment')}>
            Set the date and time
          </button>
        </li>
        <li>
          <button type="button" className="text-button" onClick={() => step('chart')}>
            Make the chart
          </button>
        </li>
      </ol>
      <button type="button" className="image-close" aria-label="Close the introduction" onClick={dismiss}>
        ×
      </button>
    </aside>
  )
}

/**
 * Until a place is chosen, stand in the largest listed town of the
 * browser's time zone (Mumbai for India) rather than at a made-up point.
 * It stays marked as a guess and is not remembered.
 */
export function useGuessedPlace() {
  useEffect(() => {
    if (useStarmap.getState().observerSet || window.location.hash.includes('loc=')) return
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    loadPlaces()
      .then((index) => {
        const row = index.file.places.findIndex(([, , , , , z]) => index.file.zones[z] === zone)
        if (row < 0 || useStarmap.getState().observerSet) return
        const [name, , region, latDeg, lonDeg] = index.file.places[row]
        const [regionName, country] = index.file.regions[region].split('|')
        useStarmap.setState({
          observerLatDeg: latDeg,
          observerLonDeg: lonDeg,
          observerName: describePlace({ name, region: regionName, country }),
          observerTimeZone: zone,
          viewerNorth: latDeg >= 0,
        })
      })
      .catch(() => {
        // The time-zone guess stands.
      })
  }, [])
}

/** Sine of 5°: the Moon has to be clearly up to be worth turning to. */
const MOON_UP = Math.sin((5 * Math.PI) / 180)

/**
 * Turns the view to the Moon when it is up, otherwise to the Lagna rising in
 * the east: on opening (unless a shared link set the camera) and after the
 * viewer enters a new place or time, so the new sky is not off-screen.
 */
export function useFaceWhatMatters(module: GrahaModule | null) {
  const reorient = useStarmap((state) => state.reorientRequest)
  const opened = useRef(window.location.hash.includes('cam='))

  useEffect(() => {
    if (!module) return
    if (reorient === 0 && opened.current) return
    opened.current = true
    const { observerLatDeg, observerLonDeg, skyTime, ayanamsa, lookToward } = useStarmap.getState()
    const date = new Date(skyTime ?? Date.now())
    const moon = module.grahaPositions(date, ayanamsa).find((g) => g.id === 'chandra')!
    const zenith = zenithInCatalogue(observerLatDeg, observerLonDeg, date)
    const up = moon.direction[0] * zenith[0] + moon.direction[1] * zenith[1] + moon.direction[2] * zenith[2]
    lookToward(up > MOON_UP ? moon.direction : module.lagna(date, observerLatDeg, observerLonDeg, ayanamsa).direction)
  }, [module, reorient])
}
