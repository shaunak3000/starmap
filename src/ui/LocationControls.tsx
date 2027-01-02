import { useEffect, useId, useState } from 'react'
import { type Place, describePlace, loadPlaces, nearestPlace, searchPlaces } from '../lib/places.ts'
import { clockFor, formatOffset, offsetMinutes } from '../lib/zoned-time.ts'
import { useStarmap } from '../state/store.ts'
import { Section } from './controls.tsx'

/** Formats a latitude or longitude the way people say it: 18.5°N, 73.9°E. */
function formatCoordinate(value: number, positive: string, negative: string): string {
  return `${Math.abs(value).toFixed(2)}°${value >= 0 ? positive : negative}`
}

/** A point close enough to a listed town to borrow its name. */
const NAME_RADIUS_KM = 25

/**
 * Where Earth view stands, which sets its horizon and, on the Jyotish page,
 * the clock a date and time are read in. Pick a town from the built-in list
 * (which brings its time zone), ask the browser, or type coordinates. The
 * browser is asked only on a click, and the place never leaves the page
 * except in a share link.
 */
export function LocationControls() {
  const lat = useStarmap((state) => state.observerLatDeg)
  const lon = useStarmap((state) => state.observerLonDeg)
  const name = useStarmap((state) => state.observerName)
  const timeZone = useStarmap((state) => state.observerTimeZone)
  const isSet = useStarmap((state) => state.observerSet)
  const setObserver = useStarmap((state) => state.setObserver)

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Place[]>([])
  const [highlight, setHighlight] = useState(0)
  const [status, setStatus] = useState<string | null>(null)
  const [coordinates, setCoordinates] = useState(false)
  const [draft, setDraft] = useState({ lat: '', lon: '' })
  const listId = useId()

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([])
      return
    }
    let current = true
    loadPlaces().then(
      (index) => {
        if (!current) return
        setResults(searchPlaces(index, query))
        setHighlight(0)
        setStatus(null)
      },
      () => current && setStatus('The town list did not load. Coordinates still work.'),
    )
    return () => {
      current = false
    }
  }, [query])

  /** A new place the viewer chose: the page turns to face its sky. */
  const reorient = () => useStarmap.setState((state) => ({ reorientRequest: state.reorientRequest + 1 }))

  const pick = (place: Place) => {
    setObserver(place.latDeg, place.lonDeg, { name: describePlace(place), timeZone: place.timeZone })
    reorient()
    setQuery('')
    setResults([])
  }

  /** A bare point takes the time zone, and if close enough the name, of the nearest listed town. */
  const setPoint = async (latDeg: number, lonDeg: number, fallbackZone?: string) => {
    try {
      const { place, km } = nearestPlace(await loadPlaces(), latDeg, lonDeg)
      setObserver(latDeg, lonDeg, {
        name: km <= NAME_RADIUS_KM ? describePlace(place) : undefined,
        timeZone: fallbackZone ?? place.timeZone,
      })
    } catch {
      setObserver(latDeg, lonDeg, { timeZone: fallbackZone })
    }
    reorient()
  }

  const locate = () => {
    if (!navigator.geolocation) {
      setStatus('This browser cannot share a location.')
      return
    }
    setStatus('Asking the browser…')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        // The browser is where the viewer is, so its own clock zone is right.
        void setPoint(position.coords.latitude, position.coords.longitude, Intl.DateTimeFormat().resolvedOptions().timeZone)
        setStatus(null)
      },
      () => setStatus('Location was not shared.'),
      { maximumAge: 600_000, timeout: 15_000 },
    )
  }

  const commitCoordinates = () => {
    const nextLat = Number(draft.lat)
    const nextLon = Number(draft.lon)
    if (!Number.isFinite(nextLat) || !Number.isFinite(nextLon) || Math.abs(nextLat) > 90 || Math.abs(nextLon) > 180) {
      setStatus('Latitude runs −90 to 90 and longitude −180 to 180; south and west are negative.')
      return
    }
    void setPoint(nextLat, nextLon)
    setCoordinates(false)
    setStatus(null)
  }

  const offset = formatOffset(offsetMinutes(Date.now(), timeZone))
  const zoneName = clockFor('zone', timeZone, lon).name(Date.now())

  return (
    <Section title="Where you stand">
      <div className="place-search">
        <input
          className="place-input"
          role="combobox"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-activedescendant={results.length ? `${listId}-${highlight}` : undefined}
          aria-label="Search a town or city"
          placeholder="Search a town or city…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onBlur={() => setResults([])}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setHighlight((h) => Math.min(results.length - 1, h + 1))
            } else if (event.key === 'ArrowUp') {
              event.preventDefault()
              setHighlight((h) => Math.max(0, h - 1))
            } else if (event.key === 'Enter' && results[highlight]) {
              pick(results[highlight])
            } else if (event.key === 'Escape') {
              setQuery('')
            }
          }}
        />
        {results.length > 0 && (
          <ul id={listId} className="place-results" role="listbox">
            {results.map((place, i) => (
              <li
                key={`${place.name}-${place.latDeg}-${place.lonDeg}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === highlight}
                onMouseEnter={() => setHighlight(i)}
                onMouseDown={(event) => {
                  // Before the input's blur, so the click lands.
                  event.preventDefault()
                  pick(place)
                }}
              >
                <span className="place-name">{place.name}</span>
                <span className="place-detail">{describePlace({ ...place, name: '' }).replace(/^, /, '')}</span>
              </li>
            ))}
          </ul>
        )}
        {query.trim().length >= 2 && results.length === 0 && !status && (
          <p className="hint">
            Not in the list, which has towns of 15,000 people or more. Try another spelling, or pick the nearest
            town: within 25 km the Lagna moves by less than a minute of time. For a village, enter its coordinates.
          </p>
        )}
      </div>

      <div className="place-current">
        <span className="place-current-name">
          {isSet ? name ?? 'Your coordinates' : `A guess: ${name ?? 'from your time zone'}`}
        </span>
        <span className="place-current-detail">
          {formatCoordinate(lat, 'N', 'S')} {formatCoordinate(lon, 'E', 'W')} · {zoneName}, {offset} today
        </span>
      </div>

      <div className="button-row">
        <button type="button" className="button ghost" onClick={locate}>
          Locate me
        </button>
        <button
          type="button"
          className="button ghost"
          aria-expanded={coordinates}
          onClick={() => {
            setDraft({ lat: lat.toFixed(2), lon: lon.toFixed(2) })
            setCoordinates((open) => !open)
          }}
        >
          Enter coordinates
        </button>
      </div>

      {coordinates && (
        <form
          className="location-row"
          onSubmit={(event) => {
            event.preventDefault()
            commitCoordinates()
          }}
        >
          <label>
            LAT
            <input
              aria-label="Latitude, degrees north"
              inputMode="decimal"
              value={draft.lat}
              onChange={(event) => setDraft((d) => ({ ...d, lat: event.target.value }))}
            />
          </label>
          <label>
            LON
            <input
              aria-label="Longitude, degrees east"
              inputMode="decimal"
              value={draft.lon}
              onChange={(event) => setDraft((d) => ({ ...d, lon: event.target.value }))}
            />
          </label>
          <button type="submit" className="button ghost">
            Set
          </button>
        </form>
      )}

      {status && <p className="hint">{status}</p>}
    </Section>
  )
}
