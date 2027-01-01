/**
 * Writes public/catalog/images.json for the image panel, and fetches its
 * pictures into public/images/:
 *
 *   - each modern figure's field (centre and size, framed on its own stars),
 *     which the panel draws as a star chart
 *   - every OpenNGC object brighter than magnitude 10 (plus all Messier
 *     objects), with JWST coverage from MAST
 *   - dso/<name>.<telescope>.jpg: curated photos of the showpieces: Hubble
 *     and Webb (CC BY 4.0) and Roman (NASA, no US copyright)
 *
 * Only openly licensed pictures are shipped: the survey cutouts tried first
 * (Mellinger, DSS2) publish no reuse licence. Committed, like the catalogue,
 * so deploys never depend on a third party being up. Resumable: existing
 * files are kept.
 *
 * Run after data:build (it frames figures from the built constellation files).
 */

import fs from 'node:fs'
import path from 'node:path'
import { RAD2DEG, cartesianToEquatorial, type Vec3 } from '../src/lib/astro.ts'
import { type Constellation, type DetailTier, decodeTier } from '../src/lib/catalog-format.ts'
import { type ImageIndex, type ImageView, type JwstSummary, projectionFor } from '../src/lib/sky-images.ts'
import { CURATED_IMAGES, EXTRA_OBJECTS, NASA_LICENSE, curatedUrls } from './curated-images.ts'
import { OUT_DIR, PROJECT_ROOT, RAW_DIR } from './sources.ts'

const IMAGE_DIR = path.join(PROJECT_ROOT, 'public', 'images')
const OPENNGC_DIR = path.join(RAW_DIR, 'openngc')
const JWST_DIR = path.join(RAW_DIR, 'jwst')
const MAST_TAP = 'https://mast.stsci.edu/vo-tap/api/v0.1/caom/sync'
/** Search no wider than this, or the Magellanic Clouds swallow half the archive. */
const JWST_MAX_RADIUS_DEG = 0.5
const OPENNGC = 'https://raw.githubusercontent.com/mattiaverga/OpenNGC/v20231203/database_files'

const DSO_MAG_LIMIT = 10

/** OpenNGC types that are not deep-sky objects (stars, duplicates, errors). */
const NOT_DSO = new Set(['*', '**', '*Ass', 'Dup', 'NonEx', 'Other', 'Nova'])

const TYPE_NAMES: Record<string, string> = {
  G: 'galaxy', GPair: 'galaxy pair', GTrpl: 'galaxy triplet', GGroup: 'galaxy group',
  OCl: 'open cluster', GCl: 'globular cluster', 'Cl+N': 'cluster with nebula',
  PN: 'planetary nebula', HII: 'H II region', EmN: 'emission nebula', RfN: 'reflection nebula',
  Neb: 'nebula', SNR: 'supernova remnant', DrkN: 'dark nebula',
}

/**
 * JWST science images within an object's extent, by instrument. Cached per
 * object in data/raw/jwst/ (null = searched, nothing found).
 */
async function jwstSummary(id: string, raDeg: number, decDeg: number, radiusDeg: number): Promise<JwstSummary | undefined> {
  const cache = path.join(JWST_DIR, `${id}.json`)
  if (fs.existsSync(cache)) return (JSON.parse(fs.readFileSync(cache, 'utf8')) as JwstSummary | null) ?? undefined

  const r = Math.min(JWST_MAX_RADIUS_DEG, Math.max(0.02, radiusDeg))
  const halfRa = Math.min(180, r / Math.max(0.01, Math.cos((decDeg * Math.PI) / 180)))
  const lo = raDeg - halfRa
  const hi = raDeg + halfRa
  const raClause =
    lo < 0 ? `(s_ra >= ${lo + 360} OR s_ra <= ${hi})`
    : hi >= 360 ? `(s_ra >= ${lo} OR s_ra <= ${hi - 360})`
    : `s_ra BETWEEN ${lo} AND ${hi}`
  const query =
    `SELECT instrument_name, COUNT(DISTINCT obs_id) AS n, MIN(t_min) AS first_mjd, MAX(t_min) AS last_mjd ` +
    `FROM ivoa.obscore WHERE obs_collection='JWST' AND dataproduct_type='image' AND calib_level >= 3 ` +
    `AND ${raClause} AND s_dec BETWEEN ${decDeg - r} AND ${decDeg + r} GROUP BY instrument_name`

  const response = await fetch(MAST_TAP, { method: 'POST', body: new URLSearchParams({ LANG: 'ADQL', QUERY: query }) })
  const xml = await response.text()
  if (!response.ok || !xml.includes('QUERY_STATUS" value="OK')) throw new Error(`MAST ${id}: HTTP ${response.status}`)

  const rows = [...xml.matchAll(/<TR><TD>([^<]*)<\/TD><TD>(\d+)<\/TD><TD>([\d.]+)<\/TD><TD>([\d.]+)<\/TD><\/TR>/g)]
  const mjdToIso = (mjd: number) => new Date((mjd - 40587) * 86400000).toISOString().slice(0, 10)
  const summary: JwstSummary | null = rows.length
    ? {
        instruments: rows
          .map((m) => ({ name: m[1].replace('/IMAGE', ''), observations: Number(m[2]) }))
          .sort((a, b) => b.observations - a.observations),
        first: mjdToIso(Math.min(...rows.map((m) => Number(m[3])))),
        latest: mjdToIso(Math.max(...rows.map((m) => Number(m[4])))),
        archiveUrl: `https://mast.stsci.edu/portal/Mashup/Clients/Mast/Portal.html?searchQuery=${encodeURIComponent(`${raDeg.toFixed(4)} ${decDeg.toFixed(4)}`)}`,
      }
    : null
  fs.mkdirSync(JWST_DIR, { recursive: true })
  fs.writeFileSync(cache, JSON.stringify(summary))
  return summary ?? undefined
}

/** FGS is Webb's guide camera: its frames are pointing aids, not observations of the target. */
function scienceOnly(summary: JwstSummary | undefined): JwstSummary | undefined {
  if (!summary) return undefined
  const instruments = summary.instruments.filter((instrument) => !instrument.name.startsWith('FGS'))
  return instruments.length ? { ...summary, instruments } : undefined
}

/** Every curated photo of one object, fetched into public/images/dso/. */
async function curatedViews(id: string): Promise<ImageView[]> {
  const views: ImageView[] = []
  for (const curated of CURATED_IMAGES.filter((image) => image.id === id)) {
    const file = `dso/${id}.${curated.telescope.toLowerCase()}.jpg`
    if (curated.telescope === 'Roman') {
      await download(file, curated.image)
      views.push({ label: 'Roman', file, credit: curated.credit, license: NASA_LICENSE, sourceUrl: curated.page })
    } else {
      const urls = curatedUrls(curated)
      await download(file, urls.image)
      views.push({ label: curated.telescope, file, credit: await scrapeCredit(urls.page), license: 'CC BY 4.0', sourceUrl: urls.page })
    }
  }
  return views
}

/** The credit line from an ESA/Hubble or ESA/Webb image page. */
async function scrapeCredit(pageUrl: string): Promise<string> {
  const html = (await (await fetch(pageUrl)).text()).replace(/\s+/g, ' ')
  const block = html.match(/<div class="credit">(.*?)<\/div>/)?.[1]
  const text = block?.replace(/<[^>]*>/g, ' ').replace(/More Information/, '').replace(/\s+/g, ' ').trim()
  if (!text) throw new Error(`no credit line on ${pageUrl}`)
  return text
}

async function download(file: string, url: string) {
  const dest = path.join(IMAGE_DIR, file)
  if (fs.existsSync(dest)) return
  const response = await fetch(url)
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) {
    throw new Error(`${url}: HTTP ${response.status}`)
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.writeFileSync(dest, Buffer.from(await response.arrayBuffer()))
}

/** Centre and angular radius of a figure, from its member stars. */
function frame(members: number[], t0: DetailTier) {
  const units: Vec3[] = members.map((i) => {
    const b = i * 5
    const v: Vec3 = [t0.attributes[b], t0.attributes[b + 1], t0.attributes[b + 2]]
    const d = Math.hypot(...v)
    return [v[0] / d, v[1] / d, v[2] / d]
  })
  const sum = units.reduce<Vec3>((acc, u) => [acc[0] + u[0], acc[1] + u[1], acc[2] + u[2]], [0, 0, 0])
  const { raHours, decDeg } = cartesianToEquatorial(sum)
  const n = Math.hypot(...sum)
  const centre: Vec3 = [sum[0] / n, sum[1] / n, sum[2] / n]
  const radiusDeg = Math.max(
    ...units.map((u) => Math.acos(Math.min(1, u[0] * centre[0] + u[1] * centre[1] + u[2] * centre[2])) * RAD2DEG),
  )
  return { raDeg: raHours * 15, decDeg, radiusDeg }
}

function parseSexagesimal(value: string, hours: boolean): number {
  const sign = value.trim().startsWith('-') ? -1 : 1
  const [a, b, c] = value.replace(/^[+-]/, '').split(':').map(Number)
  return sign * (a + b / 60 + c / 3600) * (hours ? 15 : 1)
}

async function fetchOpenNgc(): Promise<Record<string, string>[]> {
  fs.mkdirSync(OPENNGC_DIR, { recursive: true })
  const rows: Record<string, string>[] = []
  for (const name of ['NGC.csv', 'addendum.csv']) {
    const file = path.join(OPENNGC_DIR, name)
    if (!fs.existsSync(file)) {
      const response = await fetch(`${OPENNGC}/${name}`)
      if (!response.ok) throw new Error(`OpenNGC ${name}: HTTP ${response.status}`)
      fs.writeFileSync(file, await response.text())
    }
    const [header, ...lines] = fs.readFileSync(file, 'utf8').trim().split('\n')
    const columns = header.split(';')
    for (const line of lines) {
      const fields = line.split(';')
      rows.push(Object.fromEntries(columns.map((c, i) => [c, fields[i] ?? ''])))
    }
  }
  return rows
}

async function pool<T>(items: T[], size: number, work: (item: T) => Promise<void>) {
  const queue = [...items]
  const failures: string[] = []
  let done = 0
  await Promise.all(
    Array.from({ length: size }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
        try {
          await work(item)
        } catch (error) {
          failures.push((error as Error).message)
        }
        process.stdout.write(`\r  ${++done}/${items.length}   `)
      }
    }),
  )
  process.stdout.write('\n')
  return failures
}

async function main() {
  const read = (file: string) => {
    const buffer = fs.readFileSync(path.join(OUT_DIR, file))
    return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer
  }
  const t0 = decodeTier(read('t0.bin'))
  if (t0.kind !== 'detail') throw new Error('t0.bin is not a detail tier')
  const figures = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'constellations.modern.json'), 'utf8')) as Constellation[]

  const index: ImageIndex = { constellations: {}, deepSky: [] }

  console.log(`Constellation fields (${figures.length})`)
  const figureFailures = await pool(figures, 3, async (figure) => {
    const { raDeg, decDeg, radiusDeg } = frame(figure.members, t0)
    const fovDeg = Math.min(140, Math.max(10, radiusDeg * 2.4))
    index.constellations[figure.id] = {
      title: figure.name,
      raDeg,
      decDeg,
      fovDeg,
      projection: projectionFor(fovDeg),
      views: [],
    }
  })

  const rows = await fetchOpenNgc()
  const magnitude = (row: Record<string, string>) => {
    const v = Number(row['V-Mag'] || Number.NaN)
    return Number.isFinite(v) ? v : Number(row['B-Mag'] || Number.NaN)
  }
  const extraIds = new Set(EXTRA_OBJECTS.map((object) => object.id))
  const curatedIds = new Set(CURATED_IMAGES.map((image) => image.id).filter((id) => !extraIds.has(id)))
  const selected = rows.filter((row) => {
    if (NOT_DSO.has(row.Type) || !row.RA || !row.Const) return false
    const mag = magnitude(row)
    return row.M !== '' || curatedIds.has(row.Name) || (Number.isFinite(mag) && mag < DSO_MAG_LIMIT)
  })
  const missingCurated = [...curatedIds].filter((id) => !selected.some((row) => row.Name === id))
  if (missingCurated.length) throw new Error(`curated ids not in OpenNGC: ${missingCurated.join(', ')}`)

  console.log(`Deep-sky objects (${selected.length})`)
  const dsoFailures = await pool(selected, 3, async (row) => {
    const raDeg = parseSexagesimal(row.RA, true)
    const decDeg = parseSexagesimal(row.Dec, false)
    const majorArcmin = Number(row.MajAx) || 4
    const fovArcmin = Math.min(600, Math.max(8, majorArcmin * 1.5))
    const mag = magnitude(row)

    const views = await curatedViews(row.Name)
    const jwst = scienceOnly(await jwstSummary(row.Name, raDeg, decDeg, majorArcmin / 120))

    index.deepSky.push({
      id: row.Name,
      ...(jwst ? { jwst } : {}),
      ...(row.M ? { messier: Number(row.M) } : {}),
      type: TYPE_NAMES[row.Type] ?? row.Type,
      constellation: row.Const,
      ...(Number.isFinite(mag) ? { mag } : {}),
      ...(row['Common names'] ? { commonNames: row['Common names'] } : {}),
      title: row.M ? `M${Number(row.M)}` : row.Name.replace(/^(NGC|IC)0*/, '$1 '),
      raDeg,
      decDeg,
      fovDeg: fovArcmin / 60,
      projection: projectionFor(fovArcmin / 60),
      views,
    })
  })

  for (const object of EXTRA_OBJECTS) {
    const jwst = scienceOnly(await jwstSummary(object.id, object.raDeg, object.decDeg, object.fovDeg / 2))
    index.deepSky.push({
      ...object,
      ...(jwst ? { jwst } : {}),
      projection: projectionFor(object.fovDeg),
      views: await curatedViews(object.id),
    })
  }

  index.deepSky.sort((a, b) => (a.mag ?? 99) - (b.mag ?? 99))
  fs.writeFileSync(path.join(OUT_DIR, 'images.json'), JSON.stringify(index))

  const failures = [...figureFailures, ...dsoFailures]
  console.log(
    `Done: ${Object.keys(index.constellations).length} fields, ${index.deepSky.length} objects, ` +
      `${CURATED_IMAGES.length} curated images, ${index.deepSky.filter((o) => o.jwst).length} with JWST data`,
  )
  if (failures.length) {
    console.log(`${failures.length} failed (re-run to retry):\n  ${failures.slice(0, 10).join('\n  ')}`)
    process.exit(1)
  }
}

main().catch((error) => {
  console.error(`\nfetch failed: ${error.message}`)
  process.exit(1)
})
