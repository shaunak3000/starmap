import { useMemo } from 'react'
import { colourName } from '../lib/astro.ts'
import { NAKSHATRAS, RASHIS, formatDegrees, siderealPosition } from '../lib/jyotish.ts'
import type { StarNote } from '../lib/catalog-format.ts'
import { starInfo } from '../lib/star-info.ts'
import { useStarmap } from '../state/store.ts'

export function StarCard() {
  const catalog = useStarmap((state) => state.catalog)
  const selection = useStarmap((state) => state.selection)
  const unit = useStarmap((state) => state.unit)
  const select = useStarmap((state) => state.select)
  const focusOn = useStarmap((state) => state.focusOn)
  const showZodiac = useStarmap((state) => state.showZodiac)
  const ayanamsa = useStarmap((state) => state.ayanamsa)

  const info = useMemo(() => {
    if (!catalog || !selection) return null
    return starInfo(catalog, selection.index)
  }, [catalog, selection])

  if (!info) return null

  // Proper motion is ignored: a few arcseconds a century, far below a pada.
  const sidereal = showZodiac ? siderealPosition(info.position, ayanamsa) : null

  const distance =
    unit === 'pc'
      ? `${info.distancePc.toFixed(info.distancePc < 10 ? 2 : 1)} pc`
      : `${info.distanceLy.toFixed(info.distanceLy < 10 ? 2 : 1)} ly`

  return (
    <div className="star-card panel">
      <div className="star-card-head">
        <span className="star-card-swatch" style={{ background: info.swatch, color: info.swatch }} />
        <span className="star-card-name">{info.label}</span>
        <button
          type="button"
          className="star-card-close"
          aria-label="Close"
          onClick={() => select(null)}
        >
          ×
        </button>
      </div>

      {info.designations.length > 0 && (
        <div className="star-card-designations">{info.designations.join(' · ')}</div>
      )}

      <dl className="star-stats">
        <dt>Distance</dt>
        <dd>{distance}</dd>

        <dt>Apparent mag</dt>
        <dd>{info.appMag.toFixed(2)}</dd>

        <dt>Absolute mag</dt>
        <dd>{info.absMag.toFixed(2)}</dd>

        <dt>Temperature</dt>
        <dd>{Math.round(info.temperatureK).toLocaleString()} K</dd>

        <dt>Colour</dt>
        <dd>{colourName(info.colorIndex, info.meta?.spect)}</dd>

        {info.meta?.spect && (
          <>
            <dt>Spectral</dt>
            <dd>{info.meta.spect}</dd>
          </>
        )}

        {info.meta?.con && (
          <>
            <dt>Constellation</dt>
            <dd>{info.meta.con}</dd>
          </>
        )}

        {sidereal && (
          <>
            <dt>Rashi</dt>
            <dd>
              {RASHIS[sidereal.rashi].name} {formatDegrees(sidereal.degInRashi, false)}
            </dd>
            <dt>Nakshatra</dt>
            <dd>
              {NAKSHATRAS[sidereal.nakshatra].name} · pada {sidereal.pada}
            </dd>
            <dt>Ecliptic lat</dt>
            <dd>{formatDegrees(sidereal.latDeg, false)}</dd>
          </>
        )}
      </dl>

      {info.meta?.companions && <Notes title="Companions" notes={info.meta.companions} />}
      {info.meta?.variability && <Notes title="Variability" notes={info.meta.variability} />}

      {(info.meta?.planets || info.meta?.planetCandidates) && (
        <div className="star-notes">
          <div className="star-notes-title">Planets</div>
          {info.meta.planets?.map((planet) => (
            <div key={planet.name} className="star-note">
              {planet.name}
              <span className="star-note-detail">
                {[
                  planet.periodDays !== undefined && `${formatPeriod(planet.periodDays)} orbit`,
                  planet.massEarth !== undefined && `${formatEarths(planet.massEarth)} Earth masses`,
                  `${planet.method.toLowerCase()}, ${planet.year}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
          ))}
          {info.meta.planetCandidates && (
            <div className="star-note">
              Gaia candidate {info.meta.planetCandidates.join(', ')}
              <span className="star-note-detail">unconfirmed · Gaia DR4</span>
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        className="button"
        onClick={() => focusOn(info.position, Math.max(info.distancePc * 0.08, 1.5))}
      >
        Fly here
      </button>
    </div>
  )
}

function Notes({ title, notes }: { title: string; notes: StarNote[] }) {
  return (
    <div className="star-notes">
      <div className="star-notes-title">{title}</div>
      {notes.map((note) => (
        <div key={`${note.source}:${note.text}`} className="star-note">
          {note.text}
          <span className="star-note-detail">
            {[note.periodDays !== undefined && `period ${formatPeriod(note.periodDays)}`, note.source]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </div>
      ))}
    </div>
  )
}

function formatPeriod(days: number): string {
  if (days < 1) return `${(days * 24).toFixed(1)} h`
  if (days < 1000) return `${days < 10 ? days.toFixed(2) : Math.round(days)} d`
  return `${(days / 365.25).toFixed(1)} yr`
}

function formatEarths(value: number): string {
  return value < 10 ? value.toFixed(1) : Math.round(value).toLocaleString()
}
