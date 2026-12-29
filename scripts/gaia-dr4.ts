/**
 * Gaia DR4, loaded from the sky chunks fetch-gaia-dr4.ts writes, for the
 * catalogue build: lookup by source_id, a photometric calibration onto
 * AT-HYG's V / B-V system, and a positional index for catching stars whose
 * source_id changed between DR3 and DR4.
 */

import fs from 'node:fs'
import zlib from 'node:zlib'
import { DEG2RAD } from '../src/lib/astro.ts'
import { indexColumns } from './csv.ts'
import { HEALPIX3_PIXELS, gaiaChunkFile } from './sources.ts'

export interface GaiaDr4 {
  count: number
  /** Ascending, so a source_id is found by binary search. */
  ids: BigInt64Array
  raDeg: Float64Array
  decDeg: Float64Array
  /** Zero-point corrected: fitted parallax minus tentative_parallax_bias. */
  parallaxMas: Float64Array
  pmraMasYr: Float32Array
  pmdecMasYr: Float32Array
  /** NaN where DR4 has no radial velocity. */
  rvKmS: Float32Array
  gMag: Float32Array
  /** NaN where DR4 has no BP-RP colour. */
  bpRp: Float32Array
  unreliable: Uint8Array
}

const COLUMNS = [
  'source_id', 'ra', 'dec', 'parallax', 'pmra', 'pmdec', 'radial_velocity',
  'phot_g_mean_mag', 'bp_rp', 'unreliable_astrometry', 'tentative_parallax_bias',
]

const asNumber = (field: string) => (field === '' ? Number.NaN : Number(field))

export function loadGaiaDr4(): GaiaDr4 {
  const missing = Array.from({ length: HEALPIX3_PIXELS }, (_, p) => p)
    .filter((p) => !fs.existsSync(gaiaChunkFile(p)))
  if (missing.length) {
    // A partial sky would ship a catalogue with holes in it. Refuse instead.
    throw new Error(`${missing.length} Gaia DR4 chunks missing. Run: npm run data:fetch`)
  }

  const read = (pixel: number) => zlib.gunzipSync(fs.readFileSync(gaiaChunkFile(pixel)))

  // Counted first so every column is one typed array, rather than ~1 GB of
  // row strings held at once.
  let total = 0
  for (let pixel = 0; pixel < HEALPIX3_PIXELS; pixel++) {
    const csv = read(pixel)
    let lines = 0
    for (let i = csv.indexOf(10); i !== -1; i = csv.indexOf(10, i + 1)) lines++
    if (csv.length && csv[csv.length - 1] !== 10) lines++
    total += lines - 1
  }

  const dr4: GaiaDr4 = {
    count: 0,
    ids: new BigInt64Array(total),
    raDeg: new Float64Array(total),
    decDeg: new Float64Array(total),
    parallaxMas: new Float64Array(total),
    pmraMasYr: new Float32Array(total),
    pmdecMasYr: new Float32Array(total),
    rvKmS: new Float32Array(total),
    gMag: new Float32Array(total),
    bpRp: new Float32Array(total),
    unreliable: new Uint8Array(total),
  }

  // Chunks are disjoint, ascending source_id ranges, so sorting within each
  // chunk is enough for the whole array to be sorted.
  for (let pixel = 0; pixel < HEALPIX3_PIXELS; pixel++) {
    const lines = read(pixel).toString().split('\n')
    const c = indexColumns(lines[0].split(','), COLUMNS)
    const rows = lines.slice(1).filter((l) => l !== '').map((l) => l.split(','))
    const ids = rows.map((r) => BigInt(r[c.source_id]))
    const order = ids.map((_, i) => i).sort((a, b) => (ids[a] < ids[b] ? -1 : 1))

    for (const i of order) {
      const r = rows[i]
      const k = dr4.count++
      dr4.ids[k] = ids[i]
      dr4.raDeg[k] = Number(r[c.ra])
      dr4.decDeg[k] = Number(r[c.dec])
      const bias = asNumber(r[c.tentative_parallax_bias])
      dr4.parallaxMas[k] = Number(r[c.parallax]) - (Number.isFinite(bias) ? bias : 0)
      dr4.pmraMasYr[k] = asNumber(r[c.pmra])
      dr4.pmdecMasYr[k] = asNumber(r[c.pmdec])
      dr4.rvKmS[k] = asNumber(r[c.radial_velocity])
      dr4.gMag[k] = Number(r[c.phot_g_mean_mag])
      dr4.bpRp[k] = asNumber(r[c.bp_rp])
      dr4.unreliable[k] = r[c.unreliable_astrometry] === 'true' ? 1 : 0
    }
  }

  return dr4
}

/** Index of a source_id, or -1. */
export function findSource(dr4: GaiaDr4, id: bigint): number {
  let lo = 0
  let hi = dr4.count - 1
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1
    const value = dr4.ids[mid]
    if (value === id) return mid
    if (value < id) lo = mid + 1
    else hi = mid - 1
  }
  return -1
}

/**
 * Least-squares cubic in BP-RP, fitted on stars both catalogues share.
 *
 * Fitting on our own overlap rather than quoting a published transformation
 * means new DR4 stars land on exactly the magnitude and colour scale AT-HYG's
 * stars already use, so the two populations cannot be told apart by tint.
 * One refit after clipping residuals beyond `clip` drops mismatched pairs.
 */
export interface CubicFit {
  coefficients: number[]
  rms: number
  used: number
}

export function fitCubic(xs: ArrayLike<number>, ys: ArrayLike<number>, clip: number): CubicFit {
  let fit = solveCubic(xs, ys, () => true)
  fit = solveCubic(xs, ys, (x, y) => Math.abs(y - evalCubic(fit.coefficients, x)) <= clip)
  return fit
}

export function evalCubic([a, b, c, d]: number[], x: number): number {
  return a + x * (b + x * (c + x * d))
}

function solveCubic(
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  keep: (x: number, y: number) => boolean,
): CubicFit {
  const m = Array.from({ length: 4 }, () => [0, 0, 0, 0, 0])
  let used = 0
  for (let n = 0; n < xs.length; n++) {
    const x = xs[n]
    const y = ys[n]
    if (!keep(x, y)) continue
    const p = [1, x, x * x, x * x * x]
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) m[i][j] += p[i] * p[j]
      m[i][4] += p[i] * y
    }
    used++
  }

  for (let col = 0; col < 4; col++) {
    let pivot = col
    for (let r = col + 1; r < 4; r++) if (Math.abs(m[r][col]) > Math.abs(m[pivot][col])) pivot = r
    ;[m[col], m[pivot]] = [m[pivot], m[col]]
    for (let r = 0; r < 4; r++) {
      if (r === col) continue
      const f = m[r][col] / m[col][col]
      for (let k = col; k < 5; k++) m[r][k] -= f * m[col][k]
    }
  }
  const coefficients = m.map((row, i) => row[4] / row[i])

  let sumSq = 0
  for (let n = 0; n < xs.length; n++) {
    if (!keep(xs[n], ys[n])) continue
    sumSq += (ys[n] - evalCubic(coefficients, xs[n])) ** 2
  }
  return { coefficients, rms: Math.sqrt(sumSq / used), used }
}

/**
 * Finds AT-HYG stars near a sky position, for catching a star whose source_id
 * changed between releases (or that AT-HYG carries without one) before DR4
 * adds it a second time.
 */
export class SkyIndex {
  private readonly cells = new Map<string, number[]>()
  private readonly points: { x: number; y: number; z: number; mag: number }[] = []

  /** Cell edge in radians; ~41 arcsec, comfortably above any match radius. */
  private static readonly CELL = 2e-4

  private static unit(raDeg: number, decDeg: number) {
    const ra = raDeg * DEG2RAD
    const dec = decDeg * DEG2RAD
    return { x: Math.cos(dec) * Math.cos(ra), y: Math.cos(dec) * Math.sin(ra), z: Math.sin(dec) }
  }

  private static key(x: number, y: number, z: number, dx = 0, dy = 0, dz = 0) {
    const s = SkyIndex.CELL
    return `${Math.floor(x / s) + dx},${Math.floor(y / s) + dy},${Math.floor(z / s) + dz}`
  }

  add(raDeg: number, decDeg: number, mag: number): void {
    const p = { ...SkyIndex.unit(raDeg, decDeg), mag }
    const key = SkyIndex.key(p.x, p.y, p.z)
    const cell = this.cells.get(key)
    if (cell) cell.push(this.points.length)
    else this.cells.set(key, [this.points.length])
    this.points.push(p)
  }

  get size(): number {
    return this.points.length
  }

  /** True if a star within `radiusArcsec` has a magnitude within `magTolerance`. */
  hasMatch(raDeg: number, decDeg: number, mag: number, radiusArcsec: number, magTolerance: number): boolean {
    const { x, y, z } = SkyIndex.unit(raDeg, decDeg)
    const radius = (radiusArcsec / 3600) * DEG2RAD
    const span = Math.ceil(radius / SkyIndex.CELL)
    for (let dx = -span; dx <= span; dx++) {
      for (let dy = -span; dy <= span; dy++) {
        for (let dz = -span; dz <= span; dz++) {
          for (const i of this.cells.get(SkyIndex.key(x, y, z, dx, dy, dz)) ?? []) {
            const p = this.points[i]
            if (Math.hypot(p.x - x, p.y - y, p.z - z) <= radius && Math.abs(p.mag - mag) <= magTolerance) {
              return true
            }
          }
        }
      }
    }
    return false
  }
}
