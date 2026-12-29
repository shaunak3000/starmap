/**
 * Packs the raw AT-HYG catalogue into the binary tiers the app streams.
 *
 *   t0.bin  naked-eye + every named / constellation star   (metadata attached)
 *   t1.bin  down to magnitude 9
 *   t2.bin  the rest, lazy-loaded
 *
 * Run after `npm run data:fetch`.
 */

import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import zlib from 'node:zlib'
import {
  absoluteMagnitude,
  apparentMagnitude,
  equatorialToCartesian,
  spectralTypeToBv,
  type Vec3,
} from '../src/lib/astro.ts'
import {
  CATALOGUE_RADIUS_PC,
  type CatalogManifest,
  type Constellation,
  type SkyCulture,
  type StarMeta,
  encodeDetailTier,
  encodeFieldTier,
} from '../src/lib/catalog-format.ts'
import { visibilityFor } from '../src/lib/visibility.ts'
import { MAX_SPEED_KM_S, clampVelocity, spaceVelocity } from '../src/lib/proper-motion.ts'
import { indexColumns, num, splitCsvRow, str } from './csv.ts'
import { collectConstellationHips, parseStellariumSkyCulture, type RawConstellation } from './constellations.ts'
import { evalCubic, findSource, fitCubic, loadGaiaDr4, SkyIndex, type CubicFit } from './gaia-dr4.ts'
import { GrowableFloat32 } from './growable.ts'
import { loadStarExtras } from './star-extras.ts'
import { ATTRIBUTION, OUT_DIR, RAW_DIR, SKY_CULTURES } from './sources.ts'

const MAX_DISTANCE_PC = CATALOGUE_RADIUS_PC

/** HYG-lineage catalogues use a huge sentinel distance for "parallax unusable". */
const DISTANCE_SENTINEL_PC = 100000

const T0_MAG_LIMIT = 6.5
const T1_MAG_LIMIT = 9.0

/** Fallback colour when a star has neither a colour index nor a spectral type. */
const DEFAULT_BV = 0.65

/** Deep-field stars per file: ~25 MB, under GitHub's 50 MB warning. */
const DEEP_PART_STARS = 2_500_000

/**
 * BP-RP range the photometric fit is trusted over. Colours outside it are
 * clamped to the edge rather than extrapolated by a cubic.
 */
const BP_RP_MIN = -0.5
const BP_RP_MAX = 4.0

/**
 * A DR4-only star this close to an AT-HYG star of similar brightness is that
 * star under a new source_id, not a new one. The radius grows with proper
 * motion to cover the epoch gap (Hipparcos J1991.25 to DR4 J2017.5, ~26 yr).
 */
const DUPLICATE_RADIUS_ARCSEC = 3
const DUPLICATE_EPOCH_GAP_YR = 26
const DUPLICATE_MAG_TOLERANCE = 1
/** Fainter than any AT-HYG star, so no duplicate check is needed past it. */
const DUPLICATE_CHECK_MAG_LIMIT = 13.5

const REQUIRED_COLUMNS = [
  'id', 'gaia', 'hip', 'hd', 'bayer', 'flam', 'con', 'proper',
  'ra', 'dec', 'dist', 'dist_src', 'x0', 'y0', 'z0', 'mag', 'absmag', 'ci', 'rv', 'spect', 'vx', 'vy', 'vz',
]

interface Tier {
  name: string
  file: string
  magLimit: number | null
  /** Full precision for the tier the CPU reads; half for the GPU-only bulk. */
  precision: 'detail' | 'field'
  attributes: GrowableFloat32
  /** Space velocity in km/s. Omitted for the faint field, which never animates. */
  velocities?: GrowableFloat32
  count: number
}

function makeTier(
  name: string,
  file: string,
  magLimit: number | null,
  precision: 'detail' | 'field',
  withVelocity = true,
): Tier {
  return {
    name,
    file,
    magLimit,
    precision,
    attributes: new GrowableFloat32(1 << 16),
    ...(withVelocity ? { velocities: new GrowableFloat32(1 << 16) } : {}),
    count: 0,
  }
}

async function main() {
  const athygPath = path.join(RAW_DIR, 'athyg_40.csv.gz')
  for (const required of [athygPath]) {
    if (!fs.existsSync(required)) {
      throw new Error(`missing ${required}. Run: npm run data:fetch`)
    }
  }

  // Every culture's stars must survive the distance cut, or a figure loses a
  // limb. The union is what t0 has to guarantee, not any single culture's set.
  const cultures = SKY_CULTURES.map((source) => {
    const file = path.join(RAW_DIR, 'skycultures', `${source.id}.json`)
    if (!fs.existsSync(file)) {
      throw new Error(`missing ${file}. Run: npm run data:fetch`)
    }
    return {
      source,
      parsed: parseStellariumSkyCulture(fs.readFileSync(file, 'utf8'), source.id),
    }
  })

  const constellationHips = new Set<number>()
  for (const { source, parsed } of cultures) {
    const hips = collectConstellationHips(parsed.constellations)
    for (const hip of hips) constellationHips.add(hip)
    console.log(
      `  ${source.id.padEnd(16)} ${String(parsed.constellations.length).padStart(4)} figures, ` +
        `${String(hips.size).padStart(5)} stars${parsed.lunarSystem ? '  (lunar system)' : ''}`,
    )
  }
  console.log(`Sky cultures: ${cultures.length}, union of ${constellationHips.size} stars\n`)

  const tiers = [
    makeTier('naked-eye + named', 't0.bin', T0_MAG_LIMIT, 'detail'),
    makeTier('to magnitude 9', 't1.bin', T1_MAG_LIMIT, 'field'),
    // No velocities: an individual haze star cannot be seen moving, and
    // carrying them would add 15 MB to the largest asset in the project.
    makeTier('faint field', 't2.bin', null, 'field', false),
  ]

  console.log('Loading Gaia DR4…')
  const dr4 = loadGaiaDr4()
  console.log(`  ${dr4.count.toLocaleString()} DR4 sources\n`)
  const extras = loadStarExtras()
  /** DR4 sources already accounted for by an AT-HYG row. */
  const claimed = new Uint8Array(dr4.count)
  /** AT-HYG stars DR4 did not match by id, for the positional duplicate check. */
  const unmatched = new SkyIndex()
  const calibration = { bpRp: new GrowableFloat32(1 << 20), vMinusG: new GrowableFloat32(1 << 20), bv: new GrowableFloat32(1 << 20) }
  const distanceChange = new GrowableFloat32(1 << 20)
  const biggestNamedChanges: { name: string; before: number; after: number }[] = []

  const meta: StarMeta[] = []
  const hipToT0Index = new Map<number, number>()

  const stats = {
    rows: 0,
    kept: 0,
    noDistance: 0,
    beyondRange: 0,
    noMagnitude: 0,
    ciFromSpectralType: 0,
    ciDefaulted: 0,
    beyondRangeKeptForConstellation: 0,
    maxPositionDeviationPc: 0,
    velocityClamped: 0,
    dr4Upgraded: 0,
    dr4KeptHipparcos: 0,
    dr4KeptUnreliable: 0,
    dr4NoCounterpart: 0,
    dr4RvFromAthyg: 0,
    movedInside: 0,
    movedOutside: 0,
    deepAdded: 0,
    deepDuplicate: 0,
    deepUnreliable: 0,
    deepBeyondRange: 0,
    deepNoColour: 0,
  }

  let columns: Record<string, number> | undefined

  const input = readline.createInterface({
    input: fs.createReadStream(athygPath).pipe(zlib.createGunzip()),
    crlfDelay: Infinity,
  })

  for await (const line of input) {
    if (line === '') continue

    const fields = splitCsvRow(line)

    if (columns === undefined) {
      columns = indexColumns(fields, REQUIRED_COLUMNS)
      continue
    }

    stats.rows++

    const catalogueDist = num(fields[columns.dist])
    let ra = num(fields[columns.ra])
    let dec = num(fields[columns.dec])
    if (
      catalogueDist === undefined || catalogueDist <= 0 || catalogueDist >= DISTANCE_SENTINEL_PC ||
      ra === undefined || dec === undefined
    ) {
      stats.noDistance++
      continue
    }
    let dist = catalogueDist

    let mag = num(fields[columns.mag])
    let absMag = num(fields[columns.absmag])
    if (mag === undefined && absMag === undefined) {
      stats.noMagnitude++
      continue
    }
    if (mag === undefined) mag = apparentMagnitude(absMag!, catalogueDist)

    // DR4 replaces the astrometry only where AT-HYG's own distance came from
    // Gaia. Where it chose Hipparcos (mostly the very brightest stars, which
    // Gaia saturates on) that choice stands.
    const gaia = str(fields[columns.gaia])
    const dr4Index = gaia ? findSource(dr4, BigInt(gaia)) : -1
    if (dr4Index >= 0) claimed[dr4Index] = 1
    const fromGaia = str(fields[columns.dist_src])?.startsWith('G_') === true
    const upgrade = dr4Index >= 0 && fromGaia && dr4.unreliable[dr4Index] === 0

    if (upgrade) {
      ra = dr4.raDeg[dr4Index] / 15
      dec = dr4.decDeg[dr4Index]
      dist = 1000 / dr4.parallaxMas[dr4Index]
      absMag = absoluteMagnitude(mag, dist)
    } else if (absMag === undefined) {
      absMag = absoluteMagnitude(mag, dist)
    }

    const hip = num(fields[columns.hip])
    const isConstellationStar = hip !== undefined && constellationHips.has(hip)

    if (dist > MAX_DISTANCE_PC) {
      if (catalogueDist <= MAX_DISTANCE_PC) stats.movedOutside++
      if (!isConstellationStar) {
        stats.beyondRange++
        continue
      }
      stats.beyondRangeKeptForConstellation++
    } else if (catalogueDist > MAX_DISTANCE_PC) {
      stats.movedInside++
    }

    if (upgrade) {
      stats.dr4Upgraded++
      distanceChange.push((dist - catalogueDist) / catalogueDist)
    }
    if (gaia && fromGaia && dr4Index < 0) stats.dr4NoCounterpart++
    if (dr4Index >= 0 && !fromGaia) stats.dr4KeptHipparcos++
    if (dr4Index >= 0 && fromGaia && !upgrade) stats.dr4KeptUnreliable++

    const ci0 = num(fields[columns.ci])
    if (dr4Index >= 0 && ci0 !== undefined && Number.isFinite(dr4.bpRp[dr4Index])) {
      calibration.bpRp.push(dr4.bpRp[dr4Index])
      calibration.vMinusG.push(mag - dr4.gMag[dr4Index])
      calibration.bv.push(ci0)
    }
    if (dr4Index < 0) unmatched.add(ra * 15, dec, mag)

    const spect = str(fields[columns.spect])

    let ci = ci0
    if (ci === undefined) {
      ci = spectralTypeToBv(spect)
      if (ci === undefined) {
        ci = DEFAULT_BV
        stats.ciDefaulted++
      } else {
        stats.ciFromSpectralType++
      }
    }
    ci = Math.min(Math.max(ci, -0.4), 2.5)

    const [x, y, z] = equatorialToCartesian(ra, dec, dist)

    // Cross-check our trigonometry against the catalogue's own cartesian
    // columns, which only still describe the star if DR4 left it alone.
    const x0 = num(fields[columns.x0])
    const y0 = num(fields[columns.y0])
    const z0 = num(fields[columns.z0])
    if (!upgrade && x0 !== undefined && y0 !== undefined && z0 !== undefined) {
      const deviation = Math.hypot(x - x0, y - y0, z - z0)
      if (deviation > stats.maxPositionDeviationPc) {
        stats.maxPositionDeviationPc = deviation
      }
    }

    const proper = str(fields[columns.proper])
    const inT0 = isConstellationStar || proper !== undefined || mag <= T0_MAG_LIMIT
    const tierIndex = inT0 ? 0 : mag <= T1_MAG_LIMIT ? 1 : 2
    const tier = tiers[tierIndex]

    const id = num(fields[columns.id]) ?? 0
    const starIndex = tier.count

    tier.attributes.push(x, y, z, absMag, ci)
    if (tier.velocities) {
      let raw: Vec3 = [num(fields[columns.vx]) ?? 0, num(fields[columns.vy]) ?? 0, num(fields[columns.vz]) ?? 0]
      if (upgrade && Number.isFinite(dr4.pmraMasYr[dr4Index]) && Number.isFinite(dr4.pmdecMasYr[dr4Index])) {
        let rv = dr4.rvKmS[dr4Index]
        if (!Number.isFinite(rv)) {
          rv = num(fields[columns.rv]) ?? 0
          stats.dr4RvFromAthyg++
        }
        raw = spaceVelocity(dr4.raDeg[dr4Index], dec, dist, dr4.pmraMasYr[dr4Index], dr4.pmdecMasYr[dr4Index], rv)
      }
      const [vx, vy, vz] = clampVelocity(...raw)
      if (Math.hypot(vx, vy, vz) >= MAX_SPEED_KM_S) stats.velocityClamped++
      tier.velocities.push(vx, vy, vz)
    }
    tier.count++
    stats.kept++

    if (tierIndex === 0) {
      const hd = num(fields[columns.hd])
      const bayer = str(fields[columns.bayer])
      const flam = str(fields[columns.flam])
      const con = str(fields[columns.con])

      if (hip !== undefined && !hipToT0Index.has(hip)) {
        hipToT0Index.set(hip, starIndex)
      }

      // Only stars carrying an identifier are worth a metadata row; the rest are
      // anonymous points that the UI describes from geometry alone.
      if (upgrade && proper && Math.abs(dist - catalogueDist) / catalogueDist > 0.05) {
        biggestNamedChanges.push({ name: proper, before: catalogueDist, after: dist })
      }

      if (proper || bayer || flam || hip !== undefined || hd !== undefined) {
        meta.push({
          i: starIndex,
          id,
          ...(hip !== undefined ? { hip } : {}),
          ...(hd !== undefined ? { hd } : {}),
          ...(proper ? { proper } : {}),
          ...(bayer ? { bayer } : {}),
          ...(flam ? { flam } : {}),
          ...(con ? { con } : {}),
          ...(spect ? { spect } : {}),
          mag: Number(mag.toFixed(3)),
          dist: Number(dist.toFixed(4)),
          ...extras.lookup(hip, gaia, hd),
        })
      }
    }
  }

  const vMinusG = fitCubic(calibration.bpRp.toTypedArray(), calibration.vMinusG.toTypedArray(), 0.5)
  const bvFit = fitCubic(calibration.bpRp.toTypedArray(), calibration.bv.toTypedArray(), 0.3)

  // Stars DR4 measured that AT-HYG does not carry: the deep field.
  const deep = new GrowableFloat32(1 << 22)
  for (let k = 0; k < dr4.count; k++) {
    if (claimed[k]) continue
    if (dr4.unreliable[k]) {
      stats.deepUnreliable++
      continue
    }
    const dist = 1000 / dr4.parallaxMas[k]
    if (dist > MAX_DISTANCE_PC) {
      stats.deepBeyondRange++
      continue
    }
    if (!Number.isFinite(dr4.bpRp[k])) {
      // Without a colour neither V nor B-V can be placed on AT-HYG's scale.
      stats.deepNoColour++
      continue
    }

    const colour = Math.min(Math.max(dr4.bpRp[k], BP_RP_MIN), BP_RP_MAX)
    const v = dr4.gMag[k] + evalCubic(vMinusG.coefficients, colour)
    const pmMasYr = Math.hypot(dr4.pmraMasYr[k] || 0, dr4.pmdecMasYr[k] || 0)
    const radius = DUPLICATE_RADIUS_ARCSEC + (pmMasYr / 1000) * DUPLICATE_EPOCH_GAP_YR
    if (v < DUPLICATE_CHECK_MAG_LIMIT && unmatched.hasMatch(dr4.raDeg[k], dr4.decDeg[k], v, radius, DUPLICATE_MAG_TOLERANCE)) {
      stats.deepDuplicate++
      continue
    }

    const [x, y, z] = equatorialToCartesian(dr4.raDeg[k] / 15, dr4.decDeg[k], dist)
    const bv = Math.min(Math.max(evalCubic(bvFit.coefficients, colour), -0.4), 2.5)
    deep.push(x, y, z, absoluteMagnitude(v, dist), bv)
    stats.deepAdded++
  }

  // The modern set drives the summary report and stays the default culture.
  const constellations = buildConstellations(cultures[0].parsed.constellations, hipToT0Index, tiers[0])

  fs.mkdirSync(OUT_DIR, { recursive: true })

  for (const tier of tiers) {
    const attributes = tier.attributes.toTypedArray()
    const velocities = tier.velocities?.toTypedArray()
    const buffer =
      tier.precision === 'detail'
        ? encodeDetailTier(attributes, velocities)
        : encodeFieldTier(attributes, velocities)
    fs.writeFileSync(path.join(OUT_DIR, tier.file), Buffer.from(buffer))
  }

  fs.writeFileSync(path.join(OUT_DIR, 't0.meta.json'), JSON.stringify(meta))

  for (const stale of fs.readdirSync(OUT_DIR).filter((file) => /^t3\.\d+\.bin$/.test(file))) {
    fs.rmSync(path.join(OUT_DIR, stale))
  }
  const deepAttributes = deep.toTypedArray()
  const deepFiles: string[] = []
  for (let start = 0; start < stats.deepAdded; start += DEEP_PART_STARS) {
    const end = Math.min(start + DEEP_PART_STARS, stats.deepAdded)
    const file = `t3.${deepFiles.length}.bin`
    const part = deepAttributes.subarray(start * 5, end * 5)
    fs.writeFileSync(path.join(OUT_DIR, file), Buffer.from(encodeFieldTier(part)))
    deepFiles.push(file)
  }

  // One file per culture, loaded on demand. Chinese alone is 318 figures; there
  // is no reason to ship all of them to someone who only ever looks at Orion.
  const shipped: SkyCulture[] = []
  for (const { source, parsed } of cultures) {
    const built = buildConstellations(parsed.constellations, hipToT0Index, tiers[0])
    const file = `constellations.${source.id}.json`
    fs.writeFileSync(path.join(OUT_DIR, file), JSON.stringify(built))

    shipped.push({
      id: source.id,
      label: source.label,
      note: source.note,
      file,
      constellationCount: built.length,
      lunarSystem: parsed.lunarSystem,
    })

    const unresolved = built.reduce((sum, c) => sum + c.missingHip.length, 0)
    console.log(
      `  ${source.id.padEnd(16)} ${String(built.length).padStart(4)} figures drawn, ` +
        `${String(unresolved).padStart(4)} unresolved HIP`,
    )
  }

  const manifest: CatalogManifest = {
    generatedAt: new Date().toISOString(),
    maxDistancePc: MAX_DISTANCE_PC,
    sources: ATTRIBUTION,
    tiers: tiers.map((tier) => ({
      name: tier.name,
      file: tier.file,
      count: tier.count,
      magLimit: tier.magLimit,
      bytes: fs.statSync(path.join(OUT_DIR, tier.file)).size,
    })),
    deepField: {
      name: 'Gaia DR4 deep field',
      files: deepFiles,
      count: stats.deepAdded,
      bytes: deepFiles.reduce((sum, file) => sum + fs.statSync(path.join(OUT_DIR, file)).size, 0),
    },
    cultures: shipped,
  }
  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2))

  report(tiers, meta, constellations, stats)
  reportDr4(stats, distanceChange.toTypedArray(), biggestNamedChanges, vMinusG, bvFit, deepFiles)
  const c = extras.counts
  console.log(`\nStar-card extras: ${c.companions} with companions, ${c.variability} variable, ${c.planetHosts} planet hosts, ${c.candidateHosts} Gaia planet-candidate hosts`)
}

function reportDr4(
  stats: Record<string, number>,
  distanceChange: Float32Array,
  named: { name: string; before: number; after: number }[],
  vMinusG: CubicFit,
  bvFit: CubicFit,
  deepFiles: string[],
) {
  // Signed median catches a systematic (zero-point) shift; the unsigned
  // quantiles show how much individual stars moved.
  const signed = Float32Array.from(distanceChange).sort()
  const sorted = Float32Array.from(distanceChange, Math.abs).sort()
  const pct = (q: number) => `${(sorted[Math.floor(q * (sorted.length - 1))] * 100).toFixed(1)}%`
  const signedMedian = signed[Math.floor((signed.length - 1) / 2)] * 100
  const n = (key: string) => stats[key].toLocaleString()

  console.log('\nGaia DR4:')
  console.log(`  upgraded to DR4 astrometry: ${n('dr4Upgraded')} (distance change median ${pct(0.5)}, 95th pct ${pct(0.95)}; signed median ${signedMedian >= 0 ? '+' : ''}${signedMedian.toFixed(2)}%)`)
  console.log(`  kept at AT-HYG values (within range): ${n('dr4KeptHipparcos')} Hipparcos-sourced, ${n('dr4KeptUnreliable')} DR4-unreliable, ${n('dr4NoCounterpart')} with no usable DR4 parallax`)
  console.log(`  upgraded but no DR4 radial velocity (AT-HYG's used): ${n('dr4RvFromAthyg')}`)
  console.log(`  crossed the ${MAX_DISTANCE_PC} pc edge: ${n('movedInside')} moved inside, ${n('movedOutside')} moved outside`)
  console.log(`  V-G fit:  ${vMinusG.coefficients.map((c) => c.toFixed(4)).join(', ')}  rms ${vMinusG.rms.toFixed(3)} mag over ${vMinusG.used.toLocaleString()} stars`)
  console.log(`  B-V fit:  ${bvFit.coefficients.map((c) => c.toFixed(4)).join(', ')}  rms ${bvFit.rms.toFixed(3)} mag over ${bvFit.used.toLocaleString()} stars`)
  console.log(`  deep field: ${n('deepAdded')} stars in ${deepFiles.length} parts`)
  console.log(`    skipped: ${n('deepDuplicate')} duplicates of AT-HYG stars by position, ${n('deepUnreliable')} unreliable astrometry, ${n('deepBeyondRange')} beyond range, ${n('deepNoColour')} without BP-RP`)

  named.sort((a, b) => Math.abs(b.after / b.before - 1) - Math.abs(a.after / a.before - 1))
  if (named.length) {
    console.log('  named stars whose distance moved most:')
    for (const { name, before, after } of named.slice(0, 8)) {
      console.log(`    ${name.padEnd(16)} ${before.toFixed(1).padStart(8)} -> ${after.toFixed(1).padStart(8)} pc`)
    }
  }
}

function buildConstellations(
  raw: RawConstellation[],
  hipToT0Index: Map<number, number>,
  t0: Tier,
): Constellation[] {
  const positions = t0.attributes.toTypedArray()

  const distanceOf = (index: number) => {
    const base = index * 5
    return Math.hypot(positions[base], positions[base + 1], positions[base + 2])
  }

  const positionOf = (index: number): Vec3 => {
    const base = index * 5
    return [positions[base], positions[base + 1], positions[base + 2]]
  }

  return raw
    .map((constellation) => {
      const missingHip: number[] = []
      const lines: { path: number[] }[] = []

      for (const polyline of constellation.lines) {
        // A missing star breaks the chain rather than shortcutting across it,
        // so the figure keeps its true shape wherever data allows.
        let run: number[] = []
        for (const hip of polyline) {
          const index = hipToT0Index.get(hip)
          if (index === undefined) {
            if (!missingHip.includes(hip)) missingHip.push(hip)
            if (run.length >= 2) lines.push({ path: run })
            run = []
          } else {
            run.push(index)
          }
        }
        if (run.length >= 2) lines.push({ path: run })
      }

      const members = [...new Set(lines.flatMap((line) => line.path))]
      const distances = members.map(distanceOf)

      return {
        id: constellation.id,
        name: constellation.name,
        ...(constellation.english ? { english: constellation.english } : {}),
        ...(constellation.native ? { native: constellation.native } : {}),
        ...(constellation.pronounce ? { pronounce: constellation.pronounce } : {}),
        lines,
        members,
        missingHip,
        nearestPc: distances.length ? Math.min(...distances) : 0,
        farthestPc: distances.length ? Math.max(...distances) : 0,
        visibility: visibilityFor(members.map(positionOf)),
      }
    })
    // Drop figures whose stars all fell outside the catalogue: an entry with no
    // drawable line is just noise in the picker.
    .filter((constellation) => constellation.lines.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name))
}

function report(
  tiers: Tier[],
  meta: StarMeta[],
  constellations: Constellation[],
  stats: Record<string, number>,
) {
  const bytes = (file: string) => fs.statSync(path.join(OUT_DIR, file)).size
  const mb = (n: number) => `${(n / 1024 ** 2).toFixed(1)} MB`

  console.log(`\nRead ${stats.rows.toLocaleString()} catalogue rows, kept ${stats.kept.toLocaleString()}`)
  console.log(`  skipped: ${stats.noDistance.toLocaleString()} without usable distance, ${stats.beyondRange.toLocaleString()} beyond ${MAX_DISTANCE_PC} pc, ${stats.noMagnitude.toLocaleString()} without magnitude`)
  console.log(`  colour:  ${stats.ciFromSpectralType.toLocaleString()} inferred from spectral type, ${stats.ciDefaulted.toLocaleString()} defaulted to B-V ${DEFAULT_BV}`)
  console.log(`  kept beyond ${MAX_DISTANCE_PC} pc because they anchor a constellation: ${stats.beyondRangeKeptForConstellation}`)
  console.log(`  max deviation from catalogue x0/y0/z0: ${stats.maxPositionDeviationPc.toExponential(2)} pc`)
  console.log(`  velocities clamped to ${MAX_SPEED_KM_S} km/s: ${stats.velocityClamped} (bad radial velocities, not real stars)`)

  console.log('\nTiers:')
  for (const tier of tiers) {
    console.log(`  ${tier.file.padEnd(8)} ${tier.count.toLocaleString().padStart(10)} stars  ${mb(bytes(tier.file)).padStart(9)}  (${tier.name})`)
  }
  console.log(`  ${'t0.meta'.padEnd(8)} ${meta.length.toLocaleString().padStart(10)} rows   ${mb(bytes('t0.meta.json')).padStart(9)}`)

  const totalMissing = constellations.reduce((sum, c) => sum + c.missingHip.length, 0)
  const drawn = constellations.reduce((sum, c) => sum + c.lines.length, 0)
  console.log(`\nConstellations: ${constellations.length}, ${drawn} polylines, ${totalMissing} unresolved HIP references`)

  const widest = [...constellations].sort((a, b) => b.farthestPc - a.farthestPc).slice(0, 5)
  console.log('  deepest figures (nearest -> farthest member):')
  for (const c of widest) {
    console.log(`    ${c.id} ${c.name.padEnd(18)} ${c.nearestPc.toFixed(1).padStart(8)} -> ${c.farthestPc.toFixed(1).padStart(8)} pc`)
  }

  if (totalMissing > 0) {
    const worst = [...constellations]
      .filter((c) => c.missingHip.length > 0)
      .sort((a, b) => b.missingHip.length - a.missingHip.length)
      .slice(0, 5)
    console.log('  figures with unresolved stars:')
    for (const c of worst) {
      console.log(`    ${c.id}: ${c.missingHip.length} (${c.missingHip.slice(0, 6).join(', ')})`)
    }
  }
}

main().catch((error) => {
  console.error(`\nbuild failed: ${error.message}`)
  process.exit(1)
})
