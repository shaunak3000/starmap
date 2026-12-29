/**
 * Observatory images of the showpieces, shown in the image panel.
 *
 * Every code was checked against its page title on 2026-12-29; credit lines
 * are read from the page at fetch time rather than retyped here. ESA/Hubble
 * and ESA/Webb release their images under CC BY 4.0.
 */

export interface CuratedImage {
  /** OpenNGC name of the object the image shows. */
  id: string
  telescope: 'Hubble' | 'Webb'
  /** esahubble.org / esawebb.org image code. */
  code: string
}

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
]

export function curatedUrls({ telescope, code }: CuratedImage) {
  const host = telescope === 'Hubble' ? 'esahubble.org' : 'esawebb.org'
  return {
    page: `https://${host}/images/${code}/`,
    image: `https://cdn.${host}/archives/images/screen/${code}.jpg`,
  }
}
