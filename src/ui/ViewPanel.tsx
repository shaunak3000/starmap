import { useState } from 'react'
import { MAX_YEARS, describeYear } from '../lib/proper-motion.ts'
import { DISTANCE_FILTER_MAX_PC } from '../scene/StarField.tsx'
import {
  type CameraMode,
  type DistanceUnit,
  type ReferenceFrame,
  type SizeMode,
  useStarmap,
} from '../state/store.ts'
import { Section, Segmented, Slider } from './controls.tsx'
import { ShareButton } from './ShareButton.tsx'
import { formatDistance } from './format.ts'

/**
 * Drawer contents for everything about *how* you are looking: where from
 * (View), when (Time) and how the stars are drawn (Display). The View
 * drawer's sections are separate so the Jyotish page can take the ones it
 * needs.
 */
export function ViewControls() {
  return (
    <>
      <ViewpointSection />
      <LocationControls />
      <ScaleSection />
      <ShareSection />
    </>
  )
}

export function ViewpointSection() {
  const state = useStarmap()

  return (
    <Section title="Viewpoint">
      <Segmented<CameraMode>
        value={state.cameraMode}
        onChange={(value) => state.set('cameraMode', value)}
        options={[
          { value: 'earth', label: 'Earth', title: 'Stand on the Sun and look out' },
          { value: 'orbit', label: 'Orbit', title: 'Orbit a focus point' },
          { value: 'fly', label: 'Fly', title: 'Free flight (WASD, Q/E, Shift)' },
        ]}
      />
      <div className="button-row">
        <button type="button" className="button ghost" onClick={() => state.orientView('top')}>
          Top
        </button>
        <button type="button" className="button ghost" onClick={() => state.orientView('edge')}>
          Edge-on
        </button>
        <button
          type="button"
          className="button ghost"
          title="Roll the view upright again, keeping where it looks"
          disabled={state.cameraMode === 'earth'}
          onClick={() => state.set('levelRequest', state.levelRequest + 1)}
        >
          Level
        </button>
        <button type="button" className="button ghost" onClick={() => state.resetView()}>
          Reset
        </button>
      </div>
      <p className="hint">
        {state.cameraMode === 'earth'
          ? 'Drag or two-finger swipe to look around; the horizon stays level. Pinch or mouse wheel zooms.'
          : state.cameraMode === 'fly'
            ? 'WASD to move, Q/E up and down, Shift boosts. Right-drag pans.'
            : 'Drag or two-finger swipe to tumble freely, right-drag pans; pinch or mouse wheel zooms toward the cursor.'}
      </p>
    </Section>
  )
}

function ScaleSection() {
  const state = useStarmap()

  return (
    <Section title="Scale">
      <button type="button" className="button" onClick={() => state.startTour()}>
        Take the tour
      </button>
      <button type="button" className="button ghost" onClick={() => state.viewGalaxy()}>
        View the whole Galaxy
      </button>
      <p className="hint">
        Real stars reach 1 kpc; the disk and arms beyond that are a model.
      </p>
    </Section>
  )
}

export function ShareSection() {
  return (
    <Section title="Share">
      <ShareButton />
      <p className="hint">
        The address bar tracks whatever you are looking at, so any view can
        be sent as a link.
      </p>
    </Section>
  )
}

export function TimeControls() {
  const state = useStarmap()

  return (
    <>
        <Section title="Time">
          <Slider
            label="Epoch"
            value={state.years}
            min={-MAX_YEARS}
            max={MAX_YEARS}
            step={500}
            display={describeYear(state.years)}
            onChange={(value) => state.set('years', value)}
          />
          <div className="button-row">
            <button
              type="button"
              className="button ghost"
              onClick={() => state.set('years', 0)}
              disabled={state.years === 0}
            >
              Now
            </button>
            <button
              type="button"
              className="button ghost"
              onClick={() => state.set('years', -MAX_YEARS)}
            >
              −100k
            </button>
            <button
              type="button"
              className="button ghost"
              onClick={() => state.set('years', MAX_YEARS)}
            >
              +100k
            </button>
          </div>
          <p className="hint">
            Every star carries its own velocity. Wind the clock and the figures
            come apart — a constellation is an accident of <em>when</em> you look
            as much as of where you stand.
          </p>
        </Section>

        <Section title="Depth">
          <Slider
            label="True distance"
            value={state.dissolve}
            min={0}
            max={1}
            step={0.01}
            display={
              state.dissolve === 1 ? 'real' : state.dissolve === 0 ? 'sphere' : state.dissolve.toFixed(2)
            }
            onChange={(value) => state.set('dissolve', value)}
          />
          <p className="hint">
            Drag to zero and every star collapses onto one shell — the sky the
            constellations assume. Identical from Earth, nowhere else.
          </p>
        </Section>
    </>
  )
}

export function DisplayControls() {
  const state = useStarmap()

  return (
    <>
        <Section title="Stars">
          <Segmented<SizeMode>
            value={state.sizeMode}
            onChange={(value) => state.set('sizeMode', value)}
            options={[
              { value: 'apparent', label: 'Apparent', title: 'Brightness as seen from the camera' },
              { value: 'map', label: 'Map', title: 'Size by intrinsic luminosity' },
            ]}
          />
          <Slider
            label="Exposure"
            value={state.exposure}
            min={0.2}
            max={4}
            step={0.05}
            display={`${state.exposure.toFixed(2)}x`}
            onChange={(value) => state.set('exposure', value)}
          />
          <Slider
            label="Bloom"
            value={state.bloom}
            min={0}
            max={2}
            step={0.05}
            display={state.bloom === 0 ? 'off' : state.bloom.toFixed(2)}
            onChange={(value) => state.set('bloom', value)}
          />
          <Slider
            label="Range"
            value={state.maxDistancePc}
            min={10}
            max={DISTANCE_FILTER_MAX_PC}
            step={10}
            display={
              state.maxDistancePc >= DISTANCE_FILTER_MAX_PC
                ? 'all'
                : formatDistance(state.maxDistancePc, state.unit)
            }
            onChange={(value) => state.set('maxDistancePc', value)}
          />
        </Section>

        <Section title="Frame">
          <Segmented<ReferenceFrame>
            value={state.frame}
            onChange={(value) => state.set('frame', value)}
            options={[
              { value: 'equatorial', label: 'Equatorial', title: 'Earth’s celestial poles' },
              { value: 'galactic', label: 'Galactic', title: 'Aligned to the Milky Way' },
            ]}
          />
          <Segmented<DistanceUnit>
            value={state.unit}
            onChange={(value) => state.set('unit', value)}
            options={[
              { value: 'ly', label: 'Light years' },
              { value: 'pc', label: 'Parsecs' },
            ]}
          />
        </Section>
    </>
  )
}

/** Formats a latitude or longitude the way people say it: 18.5°N, 73.9°E. */
function formatCoordinate(value: number, positive: string, negative: string): string {
  return `${Math.abs(value).toFixed(1)}°${value >= 0 ? positive : negative}`
}

/**
 * Where Earth view stands, which sets its horizon. Until the viewer says, it
 * is 40°N at a longitude guessed from the time zone. Location is asked of the
 * browser only on a click, and never leaves the page except in a share link.
 */
export function LocationControls() {
  const lat = useStarmap((state) => state.observerLatDeg)
  const lon = useStarmap((state) => state.observerLonDeg)
  const isSet = useStarmap((state) => state.observerSet)
  const setObserver = useStarmap((state) => state.setObserver)
  const [draft, setDraft] = useState<{ lat: string; lon: string } | null>(null)
  const [locating, setLocating] = useState<string | null>(null)

  const commit = () => {
    if (!draft) return
    const nextLat = Number(draft.lat)
    const nextLon = Number(draft.lon)
    if (Number.isFinite(nextLat) && Number.isFinite(nextLon) && Math.abs(nextLat) <= 90) setObserver(nextLat, nextLon)
    setDraft(null)
  }

  const locate = () => {
    if (!navigator.geolocation) {
      setLocating('This browser cannot share a location.')
      return
    }
    setLocating('Asking the browser…')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setObserver(position.coords.latitude, position.coords.longitude)
        setLocating(null)
      },
      () => setLocating('Location was not shared.'),
      { maximumAge: 600_000, timeout: 15_000 },
    )
  }

  const field = (key: 'lat' | 'lon', value: number, label: string) => (
    <label>
      {key === 'lat' ? 'LAT' : 'LON'}
      <input
      aria-label={label}
      inputMode="decimal"
      value={draft ? draft[key] : value.toFixed(2)}
      onFocus={() => setDraft({ lat: lat.toFixed(2), lon: lon.toFixed(2) })}
      onChange={(event) => setDraft((d) => ({ ...(d ?? { lat: lat.toFixed(2), lon: lon.toFixed(2) }), [key]: event.target.value }))}
      onBlur={commit}
      onKeyDown={(event) => event.key === 'Enter' && (event.target as HTMLInputElement).blur()}
      />
    </label>
  )

  return (
    <Section title="Where you stand">
      <div className="location-row">
        {field('lat', lat, 'Latitude, degrees north')}
        {field('lon', lon, 'Longitude, degrees east')}
        <button type="button" className="button ghost" onClick={locate}>
          Locate me
        </button>
      </div>
      <p className="hint">
        {locating ??
          `Earth view's horizon for ${formatCoordinate(lat, 'N', 'S')} ${formatCoordinate(lon, 'E', 'W')}, now${
            isSet ? '' : ' (a guess from your time zone)'
          }. Latitude, longitude in degrees; south and west negative.`}
      </p>
    </Section>
  )
}
