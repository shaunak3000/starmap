/**
 * Downloads the Gaia DR4 slice the catalogue needs into data/raw/gaia-dr4/.
 *
 * The sky is split into the 768 HEALPix level-3 pixels. Gaia encodes the
 * level-12 pixel in the top bits of every source_id, so each pixel is one
 * contiguous source_id range — an indexed range scan the archive answers in
 * seconds, where a filter over the whole table times out.
 *
 * Resumable: a chunk already on disk is skipped. If ~/.gaia-credentials holds
 * GAIA_USER and GAIA_PASS, jobs run logged in (longer limits); otherwise
 * anonymously.
 */

import fs from 'node:fs'
import zlib from 'node:zlib'
import { CATALOGUE_RADIUS_PC } from '../src/lib/catalog-format.ts'
import { login, runJob } from './gaia-tap.ts'
import { GAIA_DR4_DIR, GAIA_G_MAG_LIMIT, HEALPIX3_PIXELS, gaiaChunkFile } from './sources.ts'

/** 2^35 per level-12 pixel times 4^9 level-12 pixels per level-3 pixel. */
const SOURCE_IDS_PER_PIXEL = 2n ** 53n

/**
 * Fetched slightly past the radius so the build, not the download, decides
 * which stars cross the edge once DR4 distances replace AT-HYG's.
 */
const MIN_PARALLAX_MAS = (1000 / CATALOGUE_RADIUS_PC) * 0.9
const MIN_PARALLAX_OVER_ERROR = 5

const COLUMNS = [
  'source_id', 'ra', 'dec', 'parallax', 'pmra', 'pmdec', 'radial_velocity',
  'phot_g_mean_mag', 'bp_rp', 'ruwe', 'unreliable_astrometry',
  // Subtracted from parallax to remove DR4's ~-55 uas zero-point offset
  // (ESA, "DR4 parallax bias correction"); empty where the recipe has no colour.
  'tentative_parallax_bias',
]

const CONCURRENCY = 3

function queryFor(pixel: number): string {
  const lo = BigInt(pixel) * SOURCE_IDS_PER_PIXEL
  const hi = lo + SOURCE_IDS_PER_PIXEL
  return (
    `SELECT ${COLUMNS.join(', ')} FROM gaiadr4.gaia_source ` +
    `WHERE source_id >= ${lo} AND source_id < ${hi} ` +
    `AND parallax > ${MIN_PARALLAX_MAS} AND parallax_over_error > ${MIN_PARALLAX_OVER_ERROR} ` +
    `AND phot_g_mean_mag < ${GAIA_G_MAG_LIMIT}`
  )
}

async function fetchPixel(pixel: number, cookie: string | undefined): Promise<number> {
  const csv = await runJob(queryFor(pixel), cookie, COLUMNS[0])
  const dest = gaiaChunkFile(pixel)
  const tmp = `${dest}.partial`
  fs.writeFileSync(tmp, zlib.gzipSync(csv))
  fs.renameSync(tmp, dest)
  return csv.toString().split('\n').length - 2
}

/** A chunk fetched before a column was added is stale, not cached. */
function hasEveryColumn(file: string): boolean {
  const header = zlib.gunzipSync(fs.readFileSync(file)).subarray(0, 512).toString().split('\n')[0].split(',')
  return COLUMNS.every((column) => header.includes(column))
}

async function main() {
  fs.mkdirSync(GAIA_DR4_DIR, { recursive: true })
  const cookie = await login()
  console.log(`Gaia DR4 -> ${GAIA_DR4_DIR} (${cookie ? 'logged in' : 'anonymous'})`)

  const todo = Array.from({ length: HEALPIX3_PIXELS }, (_, p) => p)
    .filter((p) => !fs.existsSync(gaiaChunkFile(p)) || !hasEveryColumn(gaiaChunkFile(p)))
  console.log(`  ${HEALPIX3_PIXELS - todo.length} chunks cached, ${todo.length} to fetch`)

  let done = 0
  let rows = 0
  const failed: number[] = []

  const worker = async () => {
    for (let pixel = todo.shift(); pixel !== undefined; pixel = todo.shift()) {
      try {
        const fetched = await fetchPixel(pixel, cookie)
        rows += fetched
      } catch (error) {
        failed.push(pixel)
        console.log(`\n  pixel ${pixel}: ${(error as Error).message}`)
      }
      done++
      process.stdout.write(`\r  ${done} fetched, ${rows.toLocaleString()} rows   `)
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))

  console.log(`\nDone: ${rows.toLocaleString()} rows.`)
  if (failed.length) {
    console.log(`${failed.length} chunks failed (${failed.slice(0, 10).join(', ')}…). Re-run to retry them.`)
    process.exit(1)
  }
}

main().catch((error) => {
  console.error(`\nfetch failed: ${error.message}`)
  process.exit(1)
})
