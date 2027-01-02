import { DEG2RAD, RAD2DEG, type Vec3 } from './astro.ts'

/**
 * The sidereal zodiac of Indian astronomy (Jyotish): 12 rashis of 30° and 27
 * nakshatras of 13°20′, each nakshatra in 4 padas, measured along the
 * ecliptic from a starting point fixed to the stars rather than to the
 * equinox.
 *
 * The catalogue is J2000 equatorial, a frame fixed to the stars, so in it the
 * sidereal zodiac does not move: only the equinox does, sliding backwards
 * ~50″ a year. Each ayanamsa system is therefore one number here, the J2000
 * ecliptic longitude of sidereal 0°. The ayanamsa people quote for a date is
 * that number plus the precession since J2000.
 *
 * Positions only. Nothing here interprets them.
 */

/** Mean obliquity of the ecliptic at J2000 (IAU 2006). */
export const OBLIQUITY_J2000_DEG = 23.4392911

const COS_E = Math.cos(OBLIQUITY_J2000_DEG * DEG2RAD)
const SIN_E = Math.sin(OBLIQUITY_J2000_DEG * DEG2RAD)

/** General precession in longitude, IAU 2006 linear term (5028.796″ per century). */
export const PRECESSION_DEG_PER_YEAR = 5028.796195 / 3600 / 100

export const RASHI_DEG = 30
export const NAKSHATRA_DEG = 360 / 27
export const PADA_DEG = NAKSHATRA_DEG / 4

export type AyanamsaSystem = 'lahiri' | 'chitra'

/** Spica (Chitra), ICRS J2000: 13h25m11.579s, −11°09′40.75″. */
const SPICA_RA_DEG = (13 + 25 / 60 + 11.579 / 3600) * 15
const SPICA_DEC_DEG = -(11 + 9 / 60 + 40.75 / 3600)

export const AYANAMSA_SYSTEMS: Record<AyanamsaSystem, { label: string; note: string; j2000Deg: number }> = {
  lahiri: {
    label: 'Lahiri',
    note: "India's official ayanamsa (Calendar Reform Committee, 1956), defined to put Spica near the start of Tula.",
    // 23°51′11″, as the Swiss Ephemeris computes Lahiri for J2000.0.
    j2000Deg: 23 + 51 / 60 + 11 / 3600,
  },
  chitra: {
    label: 'True Chitra',
    note: 'Pins Spica (Chitra) at exactly 180°, the start of Tula.',
    j2000Deg: eclipticFromEquatorialDeg(SPICA_RA_DEG, SPICA_DEC_DEG).lonDeg - 180,
  },
}

export const RASHIS = [
  { name: 'Mesha', native: 'मेष', western: 'Aries' },
  { name: 'Vrishabha', native: 'वृषभ', western: 'Taurus' },
  { name: 'Mithuna', native: 'मिथुन', western: 'Gemini' },
  { name: 'Karka', native: 'कर्क', western: 'Cancer' },
  { name: 'Simha', native: 'सिंह', western: 'Leo' },
  { name: 'Kanya', native: 'कन्या', western: 'Virgo' },
  { name: 'Tula', native: 'तुला', western: 'Libra' },
  { name: 'Vrishchika', native: 'वृश्चिक', western: 'Scorpio' },
  { name: 'Dhanu', native: 'धनु', western: 'Sagittarius' },
  { name: 'Makara', native: 'मकर', western: 'Capricorn' },
  { name: 'Kumbha', native: 'कुम्भ', western: 'Aquarius' },
  { name: 'Meena', native: 'मीन', western: 'Pisces' },
] as const

export const NAKSHATRAS = [
  { name: 'Ashwini', native: 'अश्विनी' },
  { name: 'Bharani', native: 'भरणी' },
  { name: 'Krittika', native: 'कृत्तिका' },
  { name: 'Rohini', native: 'रोहिणी' },
  { name: 'Mrigashira', native: 'मृगशिरा' },
  { name: 'Ardra', native: 'आर्द्रा' },
  { name: 'Punarvasu', native: 'पुनर्वसु' },
  { name: 'Pushya', native: 'पुष्य' },
  { name: 'Ashlesha', native: 'आश्लेषा' },
  { name: 'Magha', native: 'मघा' },
  { name: 'Purva Phalguni', native: 'पूर्व फाल्गुनी' },
  { name: 'Uttara Phalguni', native: 'उत्तर फाल्गुनी' },
  { name: 'Hasta', native: 'हस्त' },
  { name: 'Chitra', native: 'चित्रा' },
  { name: 'Swati', native: 'स्वाती' },
  { name: 'Vishakha', native: 'विशाखा' },
  { name: 'Anuradha', native: 'अनुराधा' },
  { name: 'Jyeshtha', native: 'ज्येष्ठा' },
  { name: 'Mula', native: 'मूल' },
  { name: 'Purva Ashadha', native: 'पूर्वाषाढा' },
  { name: 'Uttara Ashadha', native: 'उत्तराषाढा' },
  { name: 'Shravana', native: 'श्रवण' },
  { name: 'Dhanishta', native: 'धनिष्ठा' },
  { name: 'Shatabhisha', native: 'शतभिषा' },
  { name: 'Purva Bhadrapada', native: 'पूर्व भाद्रपदा' },
  { name: 'Uttara Bhadrapada', native: 'उत्तर भाद्रपदा' },
  { name: 'Revati', native: 'रेवती' },
] as const

/** J2000 ecliptic longitude and latitude of a direction in the catalogue frame. */
export function eclipticFromEquatorial([x, y, z]: Vec3): { lonDeg: number; latDeg: number } {
  const ex = x
  const ey = y * COS_E + z * SIN_E
  const ez = -y * SIN_E + z * COS_E
  const lonDeg = (Math.atan2(ey, ex) * RAD2DEG + 360) % 360
  const latDeg = Math.atan2(ez, Math.hypot(ex, ey)) * RAD2DEG
  return { lonDeg, latDeg }
}

function eclipticFromEquatorialDeg(raDeg: number, decDeg: number) {
  const ra = raDeg * DEG2RAD
  const dec = decDeg * DEG2RAD
  return eclipticFromEquatorial([Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)])
}

/** Unit vector in the catalogue frame for a J2000 ecliptic longitude and latitude. */
export function equatorialFromEcliptic(lonDeg: number, latDeg: number): Vec3 {
  const lon = lonDeg * DEG2RAD
  const lat = latDeg * DEG2RAD
  const ex = Math.cos(lat) * Math.cos(lon)
  const ey = Math.cos(lat) * Math.sin(lon)
  const ez = Math.sin(lat)
  return [ex, ey * COS_E - ez * SIN_E, ey * SIN_E + ez * COS_E]
}

/** Decimal year for a date. */
export function decimalYear(date: Date): number {
  const start = Date.UTC(date.getUTCFullYear(), 0, 1)
  const end = Date.UTC(date.getUTCFullYear() + 1, 0, 1)
  return date.getUTCFullYear() + (date.getTime() - start) / (end - start)
}

/**
 * The ayanamsa on a date: how far the equinox has slid back from sidereal 0°.
 * Linear precession, which is good to a few arcminutes across recorded
 * history and drifts further out on the time scrubber's ±100,000 years.
 */
export function ayanamsaDeg(system: AyanamsaSystem, year: number): number {
  return AYANAMSA_SYSTEMS[system].j2000Deg + PRECESSION_DEG_PER_YEAR * (year - 2000)
}

/**
 * J2000 ecliptic longitude of the March equinox of a given year: tropical 0°,
 * where Western astrology starts counting. It slides west along a fixed
 * ecliptic at the precession rate (the ecliptic's own slow tilt, a degree or
 * two over 100,000 years, is ignored).
 */
export function equinoxJ2000LonDeg(year: number): number {
  return -PRECESSION_DEG_PER_YEAR * (year - 2000)
}

/** The year the equinox sat on sidereal 0°, so the two zodiacs coincided. */
export function coincidenceYear(system: AyanamsaSystem): number {
  return 2000 - AYANAMSA_SYSTEMS[system].j2000Deg / PRECESSION_DEG_PER_YEAR
}

/** An angle wrapped to (−180°, 180°]. */
export function wrapDegrees(deg: number): number {
  return 180 - ((((180 - deg) % 360) + 360) % 360)
}

/** 2026 → "2026 CE", −1500 → "1501 BCE" (there is no year 0). */
export function formatEra(year: number): string {
  const rounded = Math.round(year)
  return rounded > 0 ? `${rounded} CE` : `${1 - rounded} BCE`
}

export interface SiderealPosition {
  /** Sidereal longitude, 0–360°. */
  lonDeg: number
  latDeg: number
  rashi: number
  /** Degrees into the rashi, 0–30. */
  degInRashi: number
  nakshatra: number
  /** 1–4. */
  pada: number
}

/** Where a direction in the catalogue frame falls in the sidereal zodiac. */
export function siderealPosition(direction: Vec3, system: AyanamsaSystem): SiderealPosition {
  const { lonDeg: j2000Lon, latDeg } = eclipticFromEquatorial(direction)
  const lonDeg = (((j2000Lon - AYANAMSA_SYSTEMS[system].j2000Deg) % 360) + 360) % 360
  const nakshatra = Math.floor(lonDeg / NAKSHATRA_DEG)
  return {
    lonDeg,
    latDeg,
    rashi: Math.floor(lonDeg / RASHI_DEG),
    degInRashi: lonDeg % RASHI_DEG,
    nakshatra,
    pada: Math.floor((lonDeg - nakshatra * NAKSHATRA_DEG) / PADA_DEG) + 1,
  }
}

/** 24.2301 → "24°13′48″"; `seconds: false` rounds to the arcminute. */
export function formatDegrees(deg: number, seconds = true): string {
  const sign = deg < 0 ? '−' : ''
  const total = Math.round(Math.abs(deg) * (seconds ? 3600 : 60))
  if (!seconds) return `${sign}${Math.floor(total / 60)}°${String(total % 60).padStart(2, '0')}′`
  const d = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  return `${sign}${d}°${String(m).padStart(2, '0')}′${String(total % 60).padStart(2, '0')}″`
}
