/**
 * Observatory images of the showpieces, shown in the image panel.
 *
 * Hubble and Webb: every code was checked against its page title on
 * 2026-12-29; credit lines are read from the page at fetch time rather than
 * retyped here. ESA/Hubble and ESA/Webb release their images under CC BY 4.0.
 *
 * Roman: NASA's first images (7 Dec 2026), checked by eye on 2027-01-01.
 * NASA pages vary too much to scrape, so URLs and credits are written out.
 * NASA media are not copyrighted in the US and may be reused crediting NASA.
 */

interface EsaImage {
  /** OpenNGC name (or EXTRA_OBJECTS id) of the object the image shows. */
  id: string
  telescope: 'Hubble' | 'Webb'
  /** esahubble.org / esawebb.org image code. */
  code: string
}

interface NasaImage {
  id: string
  telescope: 'Roman'
  image: string
  page: string
  credit: string
}

export type CuratedImage = EsaImage | NasaImage

export const NASA_LICENSE = 'NASA media: no US copyright; credit NASA'

const ROMAN_ASSETS = 'https://assets.science.nasa.gov/dynamicimage/assets/science/missions/rst/releases/2026/12'
const ROMAN_PAGES = 'https://science.nasa.gov/missions/roman-space-telescope'
const romanCredit = (processing: string) => `NASA, STScI, Caltech/IPAC; Image Processing: ${processing}`

/** Showpieces with no OpenNGC entry, placed by hand. */
export const EXTRA_OBJECTS = [
  {
    id: 'SgrA',
    title: 'Milky Way core',
    commonNames: 'Galactic Center, Sagittarius A*',
    type: 'galactic centre',
    constellation: 'Sgr',
    // Sagittarius A*, ICRS: 17h45m40.04s, -29°00'28.1".
    raDeg: 266.41683,
    decDeg: -29.00781,
    fovDeg: 1.8,
  },
]

export const CURATED_IMAGES: CuratedImage[] = [
  { id: 'NGC1976', telescope: 'Hubble', code: 'heic0601a' }, // M42 Orion Nebula
  { id: 'NGC1952', telescope: 'Hubble', code: 'heic0515a' }, // M1 Crab Nebula
  { id: 'NGC1952', telescope: 'Webb', code: 'weic2326a' },
  { id: 'NGC5194', telescope: 'Hubble', code: 'heic0506a' }, // M51 Whirlpool
  { id: 'NGC6611', telescope: 'Hubble', code: 'heic1501a' }, // M16 Pillars of Creation
  { id: 'NGC6611', telescope: 'Webb', code: 'weic2216a' },
  { id: 'NGC6720', telescope: 'Hubble', code: 'heic1310a' }, // M57 Ring Nebula
  { id: 'NGC6720', telescope: 'Webb', code: 'weic2320a' },
  { id: 'NGC5457', telescope: 'Hubble', code: 'heic0602a' }, // M101 Pinwheel
  { id: 'IC0434', telescope: 'Hubble', code: 'heic1307a' }, // Horsehead
  { id: 'NGC3372', telescope: 'Hubble', code: 'heic0707a' }, // Carina Nebula
  { id: 'NGC3324', telescope: 'Webb', code: 'weic2205a' }, // Cosmic Cliffs
  { id: 'NGC2070', telescope: 'Hubble', code: 'heic1206a' }, // Tarantula Nebula
  { id: 'NGC2070', telescope: 'Webb', code: 'weic2212a' },
  { id: 'NGC6543', telescope: 'Hubble', code: 'heic0414a' }, // Cat's Eye
  { id: 'NGC3034', telescope: 'Hubble', code: 'heic0604a' }, // M82
  { id: 'NGC3034', telescope: 'Webb', code: 'weic2410a' },
  { id: 'NGC5236', telescope: 'Hubble', code: 'heic1403a' }, // M83
  { id: 'NGC4038', telescope: 'Hubble', code: 'heic0615a' }, // Antennae
  { id: 'NGC6302', telescope: 'Hubble', code: 'heic0910h' }, // Butterfly
  { id: 'NGC6618', telescope: 'Hubble', code: 'heic0305a' }, // M17 Omega Nebula
  { id: 'NGC4594', telescope: 'Hubble', code: 'heic2506a' }, // M104 Sombrero
  { id: 'NGC6523', telescope: 'Hubble', code: 'heic1015a' }, // M8 Lagoon
  { id: 'NGC6514', telescope: 'Hubble', code: 'heic2608a' }, // M20 Trifid
  { id: 'NGC7293', telescope: 'Hubble', code: 'heic0307a' }, // Helix
  { id: 'NGC3132', telescope: 'Webb', code: 'weic2207a' }, // Southern Ring
  { id: 'NGC0346', telescope: 'Webb', code: 'weic2324a' }, // NGC 346 (SMC)
  {
    id: 'NGC1976', // M42
    telescope: 'Roman',
    image: `${ROMAN_ASSETS}/STScI-01M912197P56F57W76FA1F75HH.jpg?w=1224&h=1280&fit=clip`,
    page: `${ROMAN_PAGES}/nasas-roman-image-of-orion-nebula-showcases-widespread-star-birth`,
    credit: romanCredit('Joseph DePasquale (STScI), Robert Hurt (Caltech/IPAC), Alyssa Pagan (STScI), Dario Fadda (STScI), Maxime Rizzo (NASA-GSFC)'),
  },
  {
    id: 'NGC3372', // Carina Nebula Complex
    telescope: 'Roman',
    image: `${ROMAN_ASSETS}/STScI-01M8QASRQ19V6D7AZ4B0ME18WQ.jpg?w=1536&h=1080&fit=clip`,
    page: `${ROMAN_PAGES}/nasas-roman-sees-stellar-melting-pot-in-carina-nebula-complex`,
    credit: romanCredit('Joseph DePasquale (STScI), Alyssa Pagan (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA-GSFC)'),
  },
  {
    id: 'ESO056-115', // Large Magellanic Cloud, core
    telescope: 'Roman',
    image: `${ROMAN_ASSETS}/STScI-01M9156ZBWMDGWC0AP3K21FE14.jpg?w=1536&h=1080&fit=clip`,
    page: `${ROMAN_PAGES}/nasas-roman-captures-oddball-stars-blinking-in-large-magellanic-cloud/`,
    credit: romanCredit('Alyssa Pagan (STScI), Joseph DePasquale (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA Goddard)'),
  },
  {
    id: 'NGC1316', // Fornax A
    telescope: 'Roman',
    image: `${ROMAN_ASSETS}/STScI-01M8W9PMW9TZHR30WK044XPPQ3.jpg?w=1536&h=1080&fit=clip`,
    page: `${ROMAN_PAGES}/in-single-new-image-nasas-roman-captures-galaxy-in-flux`,
    credit: romanCredit('Alyssa Pagan (STScI), Joseph DePasquale (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA-GSFC)'),
  },
  {
    id: 'SgrA', // Milky Way core
    telescope: 'Roman',
    image: `${ROMAN_ASSETS}/STScI-01M91239P2E7R443PXVB8R7Y3H.jpg?w=1536&h=1536&fit=clip`,
    page: `${ROMAN_PAGES}/nasas-roman-reveals-milky-way-heart-home-of-monster-black-hole/`,
    credit: romanCredit('Alyssa Pagan (STScI), Joseph DePasquale (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA-GSFC)'),
  },
]

export function curatedUrls({ telescope, code }: EsaImage) {
  const host = telescope === 'Hubble' ? 'esahubble.org' : 'esawebb.org'
  return {
    page: `https://${host}/images/${code}/`,
    image: `https://cdn.${host}/archives/images/screen/${code}.jpg`,
  }
}
