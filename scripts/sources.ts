import { fileURLToPath } from 'node:url'
import path from 'node:path'

export const PROJECT_ROOT = fileURLToPath(new URL('..', import.meta.url))
export const RAW_DIR = path.join(PROJECT_ROOT, 'data', 'raw')
export const OUT_DIR = path.join(PROJECT_ROOT, 'public', 'catalog')

/** Gaia DR4, fetched by sky chunk (HEALPix level 3) by fetch-gaia-dr4.ts. */
export const GAIA_DR4_DIR = path.join(RAW_DIR, 'gaia-dr4')
export const HEALPIX3_PIXELS = 768
export const GAIA_G_MAG_LIMIT = 14

/** Star-card extras (multiplicity, variability, planets), by fetch-star-extras.ts. */
export const EXTRAS_DIR = path.join(RAW_DIR, 'extras')

export function gaiaChunkFile(pixel: number): string {
  return path.join(GAIA_DR4_DIR, `hpx3-${String(pixel).padStart(3, '0')}.csv.gz`)
}

/**
 * Stellarium is pinned to a release tag rather than tracking `master`: the sky
 * culture files are refactored between releases, and a silent upstream change
 * would break the HIP joins with no signal.
 */
const STELLARIUM_TAG = 'v25.3'

export interface RemoteSource {
  key: string
  file: string
  url: string
  /** Expected byte length, when the host advertises a stable one. */
  bytes?: number
  gzipped: boolean
}

export interface SkyCultureSource {
  /** Stellarium's directory name, and our key for the culture. */
  id: string
  /** How it is offered in the UI. */
  label: string
  /** One line on what makes this culture's sky different. */
  note: string
}

/**
 * The sky cultures we ship.
 *
 * The point of carrying more than one is that the same stars regroup entirely:
 * the figures are a cultural artefact, not a property of the sky. Indian earns
 * its place above larger sets because the nakshatras divide the sky by the
 * Moon's monthly path rather than grouping bright stars into pictures — a
 * different organising principle, not just different drawings.
 */
export const SKY_CULTURES: SkyCultureSource[] = [
  {
    id: 'modern',
    label: 'Modern (IAU)',
    note: 'The 88 official constellations, inherited from Greek and Roman tradition.',
  },
  {
    id: 'chinese',
    label: 'Chinese',
    note: 'Hundreds of small asterisms — an imperial bureaucracy mapped onto the sky.',
  },
  {
    id: 'indian',
    label: 'Indian (Nakshatras)',
    note: 'Lunar mansions dividing the sky along the Moon’s monthly path, not the Sun’s.',
  },
  {
    id: 'arabic_al-sufi',
    label: 'Arabic (al-Sufi)',
    note: 'From the tenth-century Book of Fixed Stars, source of most star names we still use.',
  },
]

export const SOURCES: RemoteSource[] = [
  {
    key: 'athyg',
    file: 'athyg_40.csv.gz',
    // Codeberg stores these under Git LFS; /media/ resolves the pointer to the
    // real object, whereas /raw/ hands back the 133-byte pointer file.
    url: 'https://codeberg.org/astronexus/athyg/media/branch/main/data/athyg_40.csv.gz',
    bytes: 199688001,
    gzipped: true,
  },
  ...SKY_CULTURES.map((culture) => ({
    key: `skyculture:${culture.id}`,
    file: `skycultures/${culture.id}.json`,
    url: `https://raw.githubusercontent.com/Stellarium/stellarium/${STELLARIUM_TAG}/skycultures/${culture.id}/index.json`,
    gzipped: false,
  })),
]

export const ATTRIBUTION = [
  {
    name: 'AT-HYG v4.0 (Astronomy Nexus)',
    url: 'https://codeberg.org/astronexus/athyg',
    license: 'CC BY-SA 4.0',
  },
  {
    name: `Stellarium modern sky culture (${STELLARIUM_TAG})`,
    url: 'https://github.com/Stellarium/stellarium',
    license: 'GPL-2.0-or-later / CC BY-SA 4.0',
  },
  {
    name: 'ESA Gaia DR3, via AT-HYG',
    url: 'https://www.cosmos.esa.int/gaia',
    license: 'CC BY-SA 3.0 IGO',
  },
  {
    name: 'ESA Gaia DR4 (astrometry upgrade + deep field)',
    url: 'https://www.cosmos.esa.int/web/gaia/data-release-4',
    license: 'Open data, credit ESA/Gaia/DPAC',
  },
  {
    name: 'Hipparcos catalogue (multiplicity, variability), via the Gaia archive',
    url: 'https://www.cosmos.esa.int/web/hipparcos',
    license: 'Open data, credit ESA',
  },
  {
    name: 'NASA Exoplanet Archive (confirmed planets)',
    url: 'https://exoplanetarchive.ipac.caltech.edu/',
    license: 'Open data, credit NASA Exoplanet Archive / NExScI',
  },
  {
    name: 'OpenNGC (deep-sky objects)',
    url: 'https://github.com/mattiaverga/OpenNGC',
    license: 'CC BY-SA 4.0',
  },
  {
    name: 'Observatory images: ESA/Hubble and ESA/Webb (per-image credits in images.json)',
    url: 'https://esahubble.org/ https://esawebb.org/',
    license: 'CC BY 4.0',
  },
  {
    name: 'Observatory images: NASA Roman Space Telescope first images (per-image credits in images.json)',
    url: 'https://science.nasa.gov/mission/roman-space-telescope/first-images',
    license: 'NASA media: no US copyright; credit NASA',
  },
  {
    name: 'Places and time zones: GeoNames cities15000 (towns of 15,000+ people)',
    url: 'https://www.geonames.org/',
    license: 'CC BY 4.0',
  },
  {
    name: 'JWST observation metadata: STScI MAST',
    url: 'https://mast.stsci.edu/',
    license: 'Open data, credit STScI/MAST',
  },
]
