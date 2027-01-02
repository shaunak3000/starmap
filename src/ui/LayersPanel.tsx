import { useMemo, useState } from 'react'
import { useStarmap } from '../state/store.ts'
import { Section, Toggle } from './controls.tsx'
import { describeVisibility } from '../lib/visibility.ts'
import { formatDistance } from './format.ts'
import type { CatalogManifest } from '../lib/catalog-format.ts'
import { constellationSkyFrame } from '../lib/constellation-view.ts'
import { siderealPosition } from '../lib/jyotish.ts'
import { fold } from '../lib/places.ts'

/**
 * Accent-free and forgiving of the usual ways Sanskrit names are written in
 * English, so "ashwini", "krittika" and "mrigashira" find Aśvinī, Kṛttikā and
 * Mṛgaśira.
 */
function loose(text: string): string {
  return fold(text)
    .replace(/sh/g, 's')
    .replace(/w/g, 'v')
    .replace(/aa/g, 'a')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/ri/g, 'r')
}

/** What turning the faint field on costs: AT-HYG's t2 plus the DR4 deep field. */
function faintFieldMegabytes(manifest: CatalogManifest | undefined): number {
  if (!manifest) return 0
  const t2 = manifest.tiers.find((tier) => tier.file === 't2.bin')?.bytes ?? 0
  return Math.round((t2 + manifest.deepField.bytes) / 1024 ** 2)
}

/** Compact month labels for the figure list. */
const MONTH_ABBR = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

/** Drawer contents: what is drawn. */
export function LayerControls() {
  const state = useStarmap()

  return (
    <Section title="Show">
      <Toggle
        label="Constellations"
        checked={state.showConstellations}
        onChange={(value) => state.set('showConstellations', value)}
      />
      <Toggle
        label="Distance labels"
        checked={state.showLabels}
        onChange={(value) => state.set('showLabels', value)}
      />
      <Toggle
        label="XYZ grid"
        checked={state.showGrid}
        onChange={(value) => state.set('showGrid', value)}
      />
      <Toggle
        label="Milky Way (model)"
        checked={state.showGalaxy}
        onChange={(value) => state.set('showGalaxy', value)}
      />
      <Toggle
        label="HR diagram"
        checked={state.showHrDiagram}
        onChange={(value) => state.set('showHrDiagram', value)}
      />
      <Toggle
        label="Horizon (Earth view)"
        checked={state.showHorizon}
        onChange={(value) => state.set('showHorizon', value)}
      />
      <Toggle
        label="Isolate selection"
        checked={state.isolate}
        onChange={(value) => state.set('isolate', value)}
      />
      <Toggle
        label={
          state.fieldLoading
            ? 'Faint field (loading…)'
            : `Faint field${state.fieldTiers.length ? '' : ` (+${faintFieldMegabytes(state.catalog?.manifest)} MB)`}`
        }
        checked={state.showFaintField}
        disabled={state.fieldLoading}
        onChange={(value) => {
          if (value) void state.enableFaintField()
          else state.set('showFaintField', false)
        }}
      />
    </Section>
  )
}

/**
 * Drawer contents: which sky culture, and which of its figures is being
 * examined. The figure list is the one thing that cannot fit at 88 entries, so
 * it fills the drawer's remaining height and scrolls within itself.
 */
export function FigureControls() {
  const state = useStarmap()
  const [filter, setFilter] = useState('')

  const constellations = useMemo(() => {
    const catalog = state.catalog
    if (!catalog) return []
    const needle = loose(filter)
    const unnamed = (name: string) => name.startsWith('Unnamed')
    // The nakshatra figures run round the zodiac, so they are listed the way
    // they are recited, Ashwini to Revati, by where each sits along it.
    const order =
      catalog.cultureId === 'indian'
        ? new Map(
            catalog.constellations.map((c) => [
              c.id,
              siderealPosition(constellationSkyFrame(c, catalog.t0).direction, state.ayanamsa).lonDeg,
            ]),
          )
        : null
    const all = [...catalog.constellations].sort((a, b) => {
      if (unnamed(a.name) !== unnamed(b.name)) return unnamed(a.name) ? 1 : -1
      return order ? order.get(a.id)! - order.get(b.id)! : a.name.localeCompare(b.name)
    })
    if (!needle) return all
    return all.filter((c) =>
      [c.name, c.english, c.pronounce, c.id].some((text) => text && loose(text).includes(needle)),
    )
  }, [state.catalog, state.ayanamsa, filter])

  const cultures = state.catalog?.manifest.cultures ?? []
  const activeCulture = cultures.find((c) => c.id === state.skyCulture)

  return (
    <div className="figure-controls">
      <p className="section-title">Sky culture</p>
      <select
        className="culture-select"
        value={state.skyCulture}
        disabled={state.cultureLoading}
        onChange={(event) => void state.setSkyCulture(event.target.value)}
      >
        {cultures.map((culture) => (
          <option key={culture.id} value={culture.id}>
            {culture.label} · {culture.constellationCount}
          </option>
        ))}
      </select>
      {activeCulture && <p className="hint culture-note">{activeCulture.note}</p>}

      <p className="section-title culture-list-title">Figures ({constellations.length})</p>
      <input
        className="constellation-search"
        placeholder="Filter figures…"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      />
      <div className="constellation-list">
        {constellations.map((constellation) => (
          <button
            key={constellation.id}
            type="button"
            className="constellation-row"
            aria-pressed={state.activeConstellation === constellation.id}
            onClick={() => state.viewConstellationFromEarth(constellation.id)}
            title={[
              constellation.english,
              constellation.pronounce,
              describeVisibility(constellation.visibility, state.viewerNorth),
              `${formatDistance(constellation.nearestPc, state.unit)} – ${formatDistance(constellation.farthestPc, state.unit)}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          >
            <span className="constellation-name">
              {constellation.name}
              {constellation.pronounce && constellation.pronounce !== constellation.name && (
                <span className="constellation-pronounce">{constellation.pronounce}</span>
              )}
            </span>
            <span className="constellation-spread">
              {MONTH_ABBR[constellation.visibility.bestMonth - 1]}
              {constellation.visibility.hemisphere !== 'both' && (
                <span className="constellation-hemi">
                  {constellation.visibility.hemisphere === 'northern' ? 'N' : 'S'}
                </span>
              )}
            </span>
          </button>
        ))}
      </div>

      {state.activeConstellation && (
        <div className="button-row">
          <button
            type="button"
            className="button"
            title="Fly out side-on, where the figure's real depth shows"
            onClick={() => state.revealConstellation(state.activeConstellation!)}
          >
            See it in 3D
          </button>
          <button type="button" className="button ghost" onClick={() => state.setActiveConstellation(null)}>
            Clear
          </button>
        </div>
      )}
    </div>
  )
}

/** Drawer contents: what the map is made of, with every source's licence. */
export function AboutControls() {
  return (
    <>
      <div className="brand">
        <span className="brand-name">starmap</span>
        <span className="brand-sub">1 kpc</span>
      </div>
      <p className="credit">
        AT-HYG v4 with Gaia DR4 astrometry, real to 1,000 pc. Star notes from Hipparcos, Gaia DR4 and the
        NASA Exoplanet Archive; deep-sky list from OpenNGC. The Milky Way layer is a model: arms from Reid et
        al. (2019).
      </p>
      <a className="page-link" href={`${import.meta.env.BASE_URL}jyotish/`}>
        Jyotish sky: nakshatras, grahas and the sidereal zodiac →
      </a>
      <SourcesSection />
    </>
  )
}

/** Every source with its licence, as the manifest lists them. */
export function SourcesSection() {
  const sources = useStarmap((state) => state.catalog?.manifest.sources ?? [])

  return (
    <Section title="Sources">
      <ul className="source-list">
        {sources.map((source) => (
          <li key={source.name}>
            {source.url.startsWith('http') && !source.url.includes(' ') ? (
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.name}
              </a>
            ) : (
              source.name
            )}
            <span>{source.license}</span>
          </li>
        ))}
      </ul>
    </Section>
  )
}
