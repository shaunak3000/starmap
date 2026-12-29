/**
 * The picture index fetch-images.ts writes to catalog/images.json: one field
 * per modern constellation (drawn as a star chart), and the deep-sky objects
 * inside each, with observatory photos where they are openly licensed.
 */

export interface ImageView {
  /** Telescope, shown on the view's tab. */
  label: string
  file: string
  credit: string
  license: string
  sourceUrl?: string
}

export interface SkyImage {
  title: string
  raDeg: number
  decDeg: number
  fovDeg: number
  projection: Projection
  /** Observatory photos; empty for most objects and every field. */
  views: ImageView[]
}

export interface DeepSkyImage extends SkyImage {
  /** OpenNGC name, e.g. NGC1976. */
  id: string
  messier?: number
  type: string
  /** IAU constellation abbreviation. */
  constellation: string
  mag?: number
  commonNames?: string
  /** What JWST has imaged within the object's extent, from STScI MAST. */
  jwst?: JwstSummary
}

export interface ImageIndex {
  constellations: Record<string, SkyImage>
  deepSky: DeepSkyImage[]
}

export interface JwstSummary {
  instruments: { name: string; observations: number }[]
  /** ISO dates of the first and latest science image. */
  first: string
  latest: string
  /** MAST portal search at the object's position. */
  archiveUrl: string
}

export type Projection = 'TAN' | 'STG'

/** Gnomonic distorts badly past ~70°; stereographic stays usable to ~150°. */
export function projectionFor(fovDeg: number): Projection {
  return fovDeg > 70 ? 'STG' : 'TAN'
}

/**
 * Where a sky position falls on a square field, as fractions of its width
 * and height from the top-left (north up, east left, as sky photos are shown).
 * Null when the point is behind the projection or outside the frame.
 */
export function projectToImage(
  raDeg: number,
  decDeg: number,
  image: Pick<SkyImage, 'raDeg' | 'decDeg' | 'fovDeg' | 'projection'>,
): { x: number; y: number } | null {
  const rad = Math.PI / 180
  const dRa = (raDeg - image.raDeg) * rad
  const dec = decDeg * rad
  const dec0 = image.decDeg * rad
  const cosC = Math.sin(dec0) * Math.sin(dec) + Math.cos(dec0) * Math.cos(dec) * Math.cos(dRa)
  if (image.projection === 'TAN' ? cosC <= 0.01 : cosC <= -0.9) return null

  // Standard coordinates (east, north) scaled by the projection's radial law.
  const k = image.projection === 'TAN' ? 1 / cosC : 2 / (1 + cosC)
  const east = k * Math.cos(dec) * Math.sin(dRa)
  const north = k * (Math.cos(dec0) * Math.sin(dec) - Math.sin(dec0) * Math.cos(dec) * Math.cos(dRa))

  const x = 0.5 - east / rad / image.fovDeg
  const y = 0.5 - north / rad / image.fovDeg
  return x >= -0.05 && x <= 1.05 && y >= -0.05 && y <= 1.05 ? { x, y } : null
}

/**
 * The IAU constellation a figure belongs to. Modern figures are their own;
 * another culture's figure takes the constellation most of its stars sit in.
 */
export function iauConstellationFor(
  cultureId: string,
  figureId: string,
  memberConstellations: (string | undefined)[],
): string | undefined {
  if (cultureId === 'modern') return figureId
  const counts = new Map<string, number>()
  for (const con of memberConstellations) if (con) counts.set(con, (counts.get(con) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
}
