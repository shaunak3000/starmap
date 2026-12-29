/**
 * Downloads what the star card says about the stars the figures are drawn
 * with: multiplicity, variability and planets. Writes data/raw/extras/.
 *
 *   hipparcos.csv        Hipparcos multiplicity + variability flags, by HIP
 *   nss.csv              Gaia DR4 binary orbits, by source_id
 *   vari.csv             Gaia DR4 variability classes, by source_id
 *   gaia-planets.csv     Gaia DR4 exoplanet candidates, by source_id
 *   planets.csv          NASA Exoplanet Archive confirmed planets (all)
 *
 * Gaia queries are limited to the union of every sky culture's stars; the
 * planet list is small enough to take whole.
 *
 * Run after fetch-athyg.ts (it needs the raw AT-HYG file and sky cultures).
 */

import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import zlib from 'node:zlib'
import { collectConstellationHips, parseStellariumSkyCulture } from './constellations.ts'
import { indexColumns, splitCsvRow } from './csv.ts'
import { login, runJob } from './gaia-tap.ts'
import { EXTRAS_DIR, RAW_DIR, SKY_CULTURES } from './sources.ts'

const EXOPLANET_TAP = 'https://exoplanetarchive.ipac.caltech.edu/TAP/sync'

const VARI_FLAGS = [
  'in_vari_cepheid', 'in_vari_rrlyrae', 'in_vari_long_period_variable', 'in_vari_eclipsing_binary',
  'in_vari_rotation_modulation', 'in_vari_short_timescale', 'in_vari_planetary_transit',
  'in_vari_flaring_star', 'in_vari_yso', 'in_vari_pms_oscillator', 'in_vari_compact_companion',
]

/** HIP -> DR3 source_id for every constellation star AT-HYG carries. */
async function constellationStars(): Promise<{ hips: number[]; gaiaIds: string[] }> {
  const hips = new Set<number>()
  for (const culture of SKY_CULTURES) {
    const file = path.join(RAW_DIR, 'skycultures', `${culture.id}.json`)
    const parsed = parseStellariumSkyCulture(fs.readFileSync(file, 'utf8'), culture.id)
    for (const hip of collectConstellationHips(parsed.constellations)) hips.add(hip)
  }

  const gaiaIds: string[] = []
  const input = readline.createInterface({
    input: fs.createReadStream(path.join(RAW_DIR, 'athyg_40.csv.gz')).pipe(zlib.createGunzip()),
    crlfDelay: Infinity,
  })
  let columns: Record<string, number> | undefined
  for await (const line of input) {
    const fields = splitCsvRow(line)
    if (!columns) {
      columns = indexColumns(fields, ['hip', 'gaia'])
      continue
    }
    const hip = Number(fields[columns.hip])
    const gaia = fields[columns.gaia]
    if (gaia && hips.has(hip)) gaiaIds.push(gaia)
  }
  return { hips: [...hips].sort((a, b) => a - b), gaiaIds }
}

async function main() {
  fs.mkdirSync(EXTRAS_DIR, { recursive: true })
  const { hips, gaiaIds } = await constellationStars()
  console.log(`Constellation stars: ${hips.length} HIP, ${gaiaIds.length} with a Gaia id`)

  const cookie = await login()
  const sourceIn = `source_id IN (${gaiaIds.join(',')})`

  const jobs: [file: string, query: string, firstColumn: string][] = [
    [
      'hipparcos.csv',
      `SELECT hip, multflag, ncomp, ccdm, varflag, hvartype, period FROM public.hipparcos WHERE hip IN (${hips.join(',')})`,
      'hip',
    ],
    [
      'nss.csv',
      `SELECT source_id, solution_type, period, eccentricity, mass_ratio FROM gaiadr4.nss_two_body_orbit WHERE ${sourceIn}`,
      'source_id',
    ],
    ['vari.csv', `SELECT source_id, ${VARI_FLAGS.join(', ')} FROM gaiadr4.vari_summary WHERE ${sourceIn}`, 'source_id'],
    [
      'gaia-planets.csv',
      `SELECT source_id, gaia_candidate_id, gaia_confirmed_id, solution_type FROM gaiadr4.gaia_exoplanet_candidates WHERE ${sourceIn}`,
      'source_id',
    ],
  ]

  for (const [file, query, firstColumn] of jobs) {
    const csv = await runJob(query, cookie, firstColumn)
    fs.writeFileSync(path.join(EXTRAS_DIR, file), csv)
    console.log(`  ${file}: ${csv.toString().trim().split('\n').length - 1} rows`)
  }

  const planets = await fetch(EXOPLANET_TAP, {
    method: 'POST',
    body: new URLSearchParams({
      query:
        'select pl_name, hostname, hip_name, hd_name, gaia_dr3_id, pl_orbper, pl_rade, pl_bmasse, discoverymethod, disc_year from pscomppars',
      format: 'csv',
    }),
  })
  const planetCsv = await planets.text()
  if (!planets.ok || !planetCsv.startsWith('pl_name')) {
    throw new Error(`exoplanet archive: HTTP ${planets.status}`)
  }
  fs.writeFileSync(path.join(EXTRAS_DIR, 'planets.csv'), planetCsv)
  console.log(`  planets.csv: ${planetCsv.trim().split('\n').length - 1} rows`)
}

main().catch((error) => {
  console.error(`\nfetch failed: ${error.message}`)
  process.exit(1)
})
