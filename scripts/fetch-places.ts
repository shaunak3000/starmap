/**
 * Builds public/catalog/places.json: every town of 15,000 people or more
 * (GeoNames cities15000, CC BY 4.0), with its state or province and IANA time
 * zone, so the place search needs no outside service and a birth time can be
 * read as local clock time at the birthplace.
 *
 *   npx tsx scripts/fetch-places.ts
 *
 * Downloads into data/raw/geonames (kept, so reruns are offline). Needs `unzip`.
 */

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { OUT_DIR, RAW_DIR } from './sources.ts'

const GEONAMES = 'https://download.geonames.org/export/dump'
const DIR = path.join(RAW_DIR, 'geonames')
/** Old and English names ("Bombay", "Poona") help only for places people might know by them. */
const ALTERNATES_MIN_POPULATION = 100_000
const MAX_ALTERNATES = 6

async function fetchOnce(name: string): Promise<string> {
  const file = path.join(DIR, name)
  if (!fs.existsSync(file)) {
    const response = await fetch(`${GEONAMES}/${name}`)
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`)
    fs.mkdirSync(DIR, { recursive: true })
    fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()))
  }
  return file
}

/** Lower-case, accent-free, for matching what people type. */
function fold(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

async function main() {
  const zip = await fetchOnce('cities15000.zip')
  const text = execFileSync('unzip', ['-p', zip, 'cities15000.txt'], { maxBuffer: 64 * 1024 ** 2 }).toString('utf8')
  const admin1 = new Map(
    fs
      .readFileSync(await fetchOnce('admin1CodesASCII.txt'), 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [code, name] = line.split('\t')
        return [code, name] as const
      }),
  )

  // Repeated strings become indexes into small tables.
  const zones: string[] = []
  const zoneIndex = new Map<string, number>()
  const regions: string[] = []
  const regionIndex = new Map<string, number>()
  const indexOf = (table: string[], lookup: Map<string, number>, value: string) => {
    if (!lookup.has(value)) {
      lookup.set(value, table.length)
      table.push(value)
    }
    return lookup.get(value)!
  }
  const rows = text
    .split('\n')
    .filter(Boolean)
    .map((line) => line.split('\t'))
    .map((f) => ({
      name: f[1],
      ascii: f[2],
      alternates: f[3],
      lat: Number(f[4]),
      lon: Number(f[5]),
      country: f[8],
      admin1: admin1.get(`${f[8]}.${f[10]}`) ?? '',
      population: Number(f[14]) || 0,
      zone: f[17],
    }))
    .filter((row) => row.zone && Number.isFinite(row.lat) && Number.isFinite(row.lon))
    .sort((a, b) => b.population - a.population)

  // Sorted by population, so the first matches are the likely ones; the
  // population itself is not shipped.
  const places = rows.map((row) => {
    const own = new Set([fold(row.name), fold(row.ascii)])
    const alternates =
      row.population >= ALTERNATES_MIN_POPULATION
        ? [...new Set(row.alternates.split(',').map((a) => a.trim()).filter((a) => /^[A-Za-z][A-Za-z .'-]{2,23}$/.test(a)).map(fold))]
            .filter((a) => !own.has(a))
            .slice(0, MAX_ALTERNATES)
        : []
    // The folded name is recomputed in the browser; only extra spellings ship.
    const spellings = [fold(row.ascii), ...alternates].filter((a) => a !== fold(row.name))
    return [
      row.name,
      spellings.join('|'),
      indexOf(regions, regionIndex, `${row.admin1}|${row.country}`),
      // Two decimals is about a kilometre: far finer than the sky can show.
      Math.round(row.lat * 100) / 100,
      Math.round(row.lon * 100) / 100,
      indexOf(zones, zoneIndex, row.zone),
    ]
  })

  const out = path.join(OUT_DIR, 'places.json')
  fs.writeFileSync(out, JSON.stringify({ zones, regions, places }))
  console.log(`${places.length} places, ${regions.length} regions, ${zones.length} time zones, ${(fs.statSync(out).size / 1024 ** 2).toFixed(2)} MB`)
}

main().catch((error) => {
  console.error(`fetch-places failed: ${error.message}`)
  process.exit(1)
})
