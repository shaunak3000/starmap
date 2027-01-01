import { useEffect, useMemo, useState } from 'react'
import { imageUrl, loadImageIndex } from '../lib/catalog-loader.ts'
import { apparentMagnitude, bvToRgb, cartesianToEquatorial } from '../lib/astro.ts'
import { FIELDS_PER_STAR } from '../lib/catalog-format.ts'
import {
  type DeepSkyImage,
  type ImageIndex,
  type SkyImage,
  iauConstellationFor,
  projectToImage,
} from '../lib/sky-images.ts'
import { useStarmap } from '../state/store.ts'

/** Faintest star drawn on the field chart, about the naked-eye limit. */
const CHART_MAG_LIMIT = 6.5

/**
 * The selected figure's patch of sky as a star chart, with the galaxies,
 * clusters and nebulae inside it. Showpieces open onto Hubble and Webb
 * photos; everything else links out to a survey view in Aladin Lite.
 */
export function ImagePanel() {
  const catalog = useStarmap((state) => state.catalog)
  const active = useStarmap((state) => state.activeConstellation)
  const [index, setIndex] = useState<ImageIndex | null>(null)
  const [failed, setFailed] = useState(false)
  const [picked, setPicked] = useState<DeepSkyImage | null>(null)
  const [viewIndex, setViewIndex] = useState(0)
  const [closed, setClosed] = useState(false)

  useEffect(() => {
    if (active && !index && !failed) {
      loadImageIndex().then(setIndex, () => setFailed(true))
    }
  }, [active, index, failed])

  useEffect(() => {
    setPicked(null)
    setViewIndex(0)
    setClosed(false)
  }, [active])

  const figure = useMemo(
    () => catalog?.constellations.find((c) => c.id === active),
    [catalog, active],
  )

  const iau = useMemo(() => {
    if (!catalog || !active || !figure) return undefined
    const memberConstellations = figure.members.map((i) => catalog.metaByIndex.get(i)?.con)
    return iauConstellationFor(catalog.cultureId, active, memberConstellations)
  }, [catalog, active, figure])

  const field = iau ? index?.constellations[iau] : undefined

  /** The figure's lines as RA/Dec polylines. */
  const polylines = useMemo(() => {
    if (!catalog || !figure) return []
    const { attributes } = catalog.t0
    return figure.lines.map((line) =>
      line.path.map((i) => {
        const b = i * FIELDS_PER_STAR
        const { raHours, decDeg } = cartesianToEquatorial([attributes[b], attributes[b + 1], attributes[b + 2]])
        return { raDeg: raHours * 15, decDeg }
      }),
    )
  }, [catalog, figure])

  /** Naked-eye stars inside the field, north up and east left like a sky photo. */
  const stars = useMemo(() => {
    if (!catalog || !field) return []
    const { attributes, count } = catalog.t0
    const out: { x: number; y: number; r: number; fill: string }[] = []
    for (let i = 0; i < count; i++) {
      const b = i * FIELDS_PER_STAR
      const position: [number, number, number] = [attributes[b], attributes[b + 1], attributes[b + 2]]
      const mag = apparentMagnitude(attributes[b + 3], Math.hypot(...position))
      if (mag > CHART_MAG_LIMIT) continue
      const { raHours, decDeg } = cartesianToEquatorial(position)
      const p = projectToImage(raHours * 15, decDeg, field)
      if (!p) continue
      const [r, g, bl] = bvToRgb(attributes[b + 4]).map((c) => Math.round(155 + c * 100))
      out.push({ ...p, r: 0.002 + 0.0022 * (CHART_MAG_LIMIT - mag), fill: `rgb(${r},${g},${bl})` })
    }
    return out
  }, [catalog, field])

  if (!active || !index || !iau || !field || closed) return null

  const objects = index.deepSky.filter((object) => object.constellation === iau)
  const photographed = objects.filter((object) => object.views.length > 0)
  const others = objects.filter((object) => object.views.length === 0)
  const view = picked?.views[Math.min(viewIndex, picked.views.length - 1)]
  const caption = picked
    ? describe(picked)
    : `${field.title} · ${field.fovDeg.toFixed(0)}° field · stars to magnitude ${CHART_MAG_LIMIT}`

  const choose = (object: DeepSkyImage | null) => {
    setPicked(object)
    setViewIndex(0)
  }

  return (
    <div className="image-panel panel">
      <div className="image-head">
        {picked ? (
          <button type="button" className="image-back" onClick={() => choose(null)}>
            ← {field.title}
          </button>
        ) : (
          <span className="image-title">{field.title}</span>
        )}
        {picked && picked.views.length > 1 && (
          <div className="image-tabs">
            {picked.views.map((v, i) => (
              <button
                key={v.label}
                type="button"
                className={`image-tab${i === viewIndex ? ' is-active' : ''}`}
                onClick={() => setViewIndex(i)}
              >
                {v.label}
              </button>
            ))}
          </div>
        )}
        <button type="button" className="image-close" aria-label="Close images" onClick={() => setClosed(true)}>
          ×
        </button>
      </div>

      {!picked && (
        <div className="image-frame">
          <svg className="image-overlay" viewBox="0 0 1 1" preserveAspectRatio="none" role="img" aria-label={caption}>
            {stars.map((star, n) => (
              <circle key={n} className="chart-star" cx={star.x} cy={star.y} r={star.r} fill={star.fill} />
            ))}
            {polylines.map((line, n) => (
              <polyline
                key={n}
                points={line
                  .map((p) => projectToImage(p.raDeg, p.decDeg, field))
                  .filter((p): p is { x: number; y: number } => p !== null)
                  .map((p) => `${p.x},${p.y}`)
                  .join(' ')}
              />
            ))}
            {objects.map((object) => {
              const p = projectToImage(object.raDeg, object.decDeg, field)
              if (!p) return null
              const r = Math.min(0.06, Math.max(0.012, object.fovDeg / 1.5 / field.fovDeg / 2))
              return (
                <g key={object.id} className="chart-object" onClick={() => choose(object)}>
                  <circle cx={p.x} cy={p.y} r={r}>
                    <title>{describe(object)}</title>
                  </circle>
                  {(object.messier || object.views.length > 0) && (
                    <text x={p.x + r + 0.006} y={p.y + 0.008}>
                      {object.title}
                    </text>
                  )}
                </g>
              )
            })}
          </svg>
        </div>
      )}
      {view && (
        <div className="image-frame is-photo">
          <a href={imageUrl(view.file)} target="_blank" rel="noreferrer">
            <img src={imageUrl(view.file)} alt={caption} loading="lazy" />
          </a>
        </div>
      )}

      <div className="image-caption">{caption}</div>
      {picked?.jwst && (
        <div className="image-jwst">
          JWST has imaged this:{' '}
          {picked.jwst.instruments.map((i) => `${i.name} ×${i.observations}`).join(', ')} · since{' '}
          {picked.jwst.first} ·{' '}
          <a href={picked.jwst.archiveUrl} target="_blank" rel="noreferrer">
            MAST archive
          </a>
        </div>
      )}
      <div className="image-credit">
        {view && (
          <>
            {view.sourceUrl ? (
              <a href={view.sourceUrl} target="_blank" rel="noreferrer">
                {view.credit}
              </a>
            ) : (
              view.credit
            )}{' '}
            · {view.license} ·{' '}
          </>
        )}
        <a href={aladinUrl(picked ?? field)} target="_blank" rel="noreferrer">
          Survey photo in Aladin Lite
        </a>
      </div>

      {!picked && photographed.length > 0 && (
        <>
          <div className="image-strip-title">Photographed by Hubble, Webb and Roman</div>
          <div className="image-strip">
            {photographed.map((object) => (
              <button
                key={object.id}
                type="button"
                className="image-thumb"
                title={describe(object)}
                onClick={() => choose(object)}
              >
                <img src={imageUrl(object.views[0].file)} alt={object.title} loading="lazy" />
                <span>{object.title}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {!picked && others.length > 0 && (
        <>
          <div className="image-strip-title">
            {photographed.length > 0 ? `${others.length} more` : others.length} deep-sky object
            {others.length === 1 ? '' : 's'} in {field.title}
          </div>
          <div className="image-chips">
            {others.map((object) => (
              <button
                key={object.id}
                type="button"
                className="image-chip"
                title={describe(object)}
                onClick={() => choose(object)}
              >
                {object.title}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

/** Aladin Lite centred on a field or object: DSS2 for small things, Mellinger for wide fields. */
function aladinUrl(image: SkyImage): string {
  const fov = Math.max(image.fovDeg, 0.1)
  const survey = fov > 2 ? 'P/Mellinger/color' : 'P/DSS2/color'
  const target = `${image.raDeg.toFixed(4)} ${image.decDeg >= 0 ? '+' : ''}${image.decDeg.toFixed(4)}`
  return `https://aladin.cds.unistra.fr/AladinLite/?${new URLSearchParams({ target, fov: fov.toFixed(2), survey })}`
}

function describe(object: DeepSkyImage): string {
  const names = object.commonNames?.split(',')[0]
  const alias = object.messier ? object.id.replace(/^(NGC|IC)0*/, '$1 ') : undefined
  return [
    [object.title, names].filter(Boolean).join(' — '),
    object.type,
    object.mag !== undefined ? `mag ${object.mag.toFixed(1)}` : undefined,
    alias,
  ]
    .filter(Boolean)
    .join(' · ')
}
