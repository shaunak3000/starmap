/**
 * Town search over the packed GeoNames list (scripts/fetch-places.ts): every
 * place of 15,000 people or more, largest first, each with its time zone.
 */

export interface Place {
  name: string
  region: string
  /** ISO 3166 country code. */
  country: string
  latDeg: number
  lonDeg: number
  timeZone: string
}

/** The file as written: rows of [name, spellings, region, lat, lon, zone]. */
export interface PlaceFile {
  zones: string[]
  regions: string[]
  places: [string, string, number, number, number, number][]
}

export interface PlaceIndex {
  file: PlaceFile
  /** Folded name plus every extra spelling, per row. */
  keys: string[][]
}

/** Lower-case, accent-free, for matching what people type. */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

export function indexPlaces(file: PlaceFile): PlaceIndex {
  return {
    file,
    keys: file.places.map(([name, spellings]) => [fold(name), ...(spellings ? spellings.split('|') : [])]),
  }
}

export function placeAt(index: PlaceIndex, row: number): Place {
  const [name, , region, latDeg, lonDeg, zone] = index.file.places[row]
  const [regionName, country] = index.file.regions[region].split('|')
  return { name, region: regionName, country, latDeg, lonDeg, timeZone: index.file.zones[zone] }
}

/**
 * Best matches first: the exact name, then an exact other spelling ("Poona"
 * is Pune, ahead of Poonamalle), then names and spellings that start with the
 * query, then a later word of the name ("York" in "New York"; "nagar" inside
 * "Ahmednagar" does not count). Ties keep list order, which is by
 * population, so the Pune people mean comes before any namesake.
 */
export function searchPlaces(index: PlaceIndex, query: string, limit = 8): Place[] {
  const q = fold(query)
  if (q.length < 2) return []
  const tiers: number[][] = [[], [], [], [], []]
  index.keys.forEach((keys, row) => {
    const [name, ...spellings] = keys
    if (name === q) tiers[0].push(row)
    else if (spellings.includes(q)) tiers[1].push(row)
    else if (name.startsWith(q)) tiers[2].push(row)
    else if (spellings.some((key) => key.startsWith(q))) tiers[3].push(row)
    else if (name.split(/[\s-]+/).some((word) => word.startsWith(q))) tiers[4].push(row)
  })
  return tiers
    .flat()
    .slice(0, limit)
    .map((row) => placeAt(index, row))
}

/** The listed place nearest a point, by great-circle distance, and how far it is. */
export function nearestPlace(index: PlaceIndex, latDeg: number, lonDeg: number): { place: Place; km: number } {
  const rad = Math.PI / 180
  let best = 0
  let bestCos = -2
  const sinLat = Math.sin(latDeg * rad)
  const cosLat = Math.cos(latDeg * rad)
  index.file.places.forEach(([, , , lat, lon], row) => {
    const c = sinLat * Math.sin(lat * rad) + cosLat * Math.cos(lat * rad) * Math.cos((lon - lonDeg) * rad)
    if (c > bestCos) {
      bestCos = c
      best = row
    }
  })
  return { place: placeAt(index, best), km: Math.acos(Math.min(1, bestCos)) * 6371 }
}

/** "Pune, Maharashtra, India". */
export function describePlace(place: Pick<Place, 'name' | 'region' | 'country'>): string {
  let country = place.country
  try {
    country = new Intl.DisplayNames(['en'], { type: 'region' }).of(place.country) ?? place.country
  } catch {
    // An unknown code stays as it is.
  }
  return [place.name, place.region, country].filter(Boolean).join(', ')
}

let cached: Promise<PlaceIndex> | null = null

/** Loaded on first use: about 0.7 MB over the wire. */
export function loadPlaces(): Promise<PlaceIndex> {
  cached ??= fetch(`${import.meta.env.BASE_URL}catalog/places.json`)
    .then((response) => {
      if (!response.ok) throw new Error(`places: HTTP ${response.status}`)
      return response.json() as Promise<PlaceFile>
    })
    .then(indexPlaces)
  cached.catch(() => {
    cached = null
  })
  return cached
}
