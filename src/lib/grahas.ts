import { Body, GeoVector, MakeTime, RotateVector, Rotation_EQD_EQJ, SiderealTime, Vector } from 'astronomy-engine'
import type { Vec3 } from './astro.ts'
import {
  type AyanamsaSystem,
  OBLIQUITY_J2000_DEG,
  PRECESSION_DEG_PER_YEAR,
  equatorialFromEcliptic,
  siderealPosition,
  type SiderealPosition,
} from './jyotish.ts'

/**
 * The nine grahas for a moment in time: geocentric positions in the
 * catalogue's J2000 frame, so they can be drawn among the stars and read off
 * the same sidereal zodiac. Bodies come from astronomy-engine (VSOP87 /
 * ELP, arcminute-level); Rahu and Ketu are the Moon's mean nodes, the
 * convention most Jyotish software defaults to.
 *
 * Geocentric, not topocentric: the Moon can sit up to ~1° elsewhere for a
 * particular place, which a chart for a birthplace would correct.
 */

export type GrahaId = 'surya' | 'chandra' | 'mangala' | 'budha' | 'guru' | 'shukra' | 'shani' | 'rahu' | 'ketu'

export interface GrahaDefinition {
  id: GrahaId
  name: string
  native: string
  english: string
  body?: Body
  /** Classical combustion limits in degrees from the Sun (direct, retrograde). */
  combust?: [number, number]
  colour: string
}

export const GRAHAS: GrahaDefinition[] = [
  { id: 'surya', name: 'Surya', native: 'सूर्य', english: 'Sun', body: Body.Sun, colour: '#ffd27a' },
  { id: 'chandra', name: 'Chandra', native: 'चन्द्र', english: 'Moon', body: Body.Moon, combust: [12, 12], colour: '#e8eef8' },
  { id: 'mangala', name: 'Mangala', native: 'मङ्गल', english: 'Mars', body: Body.Mars, combust: [17, 17], colour: '#ff7a5c' },
  { id: 'budha', name: 'Budha', native: 'बुध', english: 'Mercury', body: Body.Mercury, combust: [14, 12], colour: '#9fe0a8' },
  { id: 'guru', name: 'Guru', native: 'गुरु', english: 'Jupiter', body: Body.Jupiter, combust: [11, 11], colour: '#ffcf5a' },
  { id: 'shukra', name: 'Shukra', native: 'शुक्र', english: 'Venus', body: Body.Venus, combust: [10, 8], colour: '#fff4d6' },
  { id: 'shani', name: 'Shani', native: 'शनि', english: 'Saturn', body: Body.Saturn, combust: [15, 15], colour: '#b9a9e8' },
  { id: 'rahu', name: 'Rahu', native: 'राहु', english: 'ascending lunar node', colour: '#9aa7b8' },
  { id: 'ketu', name: 'Ketu', native: 'केतु', english: 'descending lunar node', colour: '#9aa7b8' },
]

export interface GrahaPosition extends SiderealPosition {
  id: GrahaId
  name: string
  native: string
  colour: string
  /** Unit vector in the catalogue frame. */
  direction: Vec3
  retrograde: boolean
  combust: boolean
}

const DAY_MS = 86_400_000

/** Julian centuries of TT since J2000; UTC is close enough for the mean node. */
function centuriesSinceJ2000(date: Date): number {
  return (date.getTime() - Date.UTC(2000, 0, 1, 12)) / DAY_MS / 36525
}

/**
 * Mean longitude of the Moon's ascending node, moved from the equinox of date
 * into the J2000 frame (Meeus, Astronomical Algorithms, 47.7).
 */
function meanNodeJ2000Deg(date: Date): number {
  const t = centuriesSinceJ2000(date)
  const ofDate = 125.0445479 - 1934.1362891 * t + 0.0020754 * t * t + (t * t * t) / 467441
  return ofDate - PRECESSION_DEG_PER_YEAR * 100 * t
}

function direction(definition: GrahaDefinition, date: Date): Vec3 {
  if (definition.body) {
    const v = GeoVector(definition.body, MakeTime(date), true)
    const length = Math.hypot(v.x, v.y, v.z)
    return [v.x / length, v.y / length, v.z / length]
  }
  const node = meanNodeJ2000Deg(date) + (definition.id === 'ketu' ? 180 : 0)
  return equatorialFromEcliptic(node, 0)
}

/** Signed difference b − a in degrees, wrapped to (−180, 180]. */
function wrapped(a: number, b: number): number {
  return ((((b - a) % 360) + 540) % 360) - 180
}

export function grahaPositions(date: Date, system: AyanamsaSystem): GrahaPosition[] {
  const before = new Date(date.getTime() - DAY_MS / 2)
  const after = new Date(date.getTime() + DAY_MS / 2)
  const sun = siderealPosition(direction(GRAHAS[0], date), system)

  return GRAHAS.map((definition) => {
    const dir = direction(definition, date)
    const position = siderealPosition(dir, system)
    const motion = wrapped(
      siderealPosition(direction(definition, before), system).lonDeg,
      siderealPosition(direction(definition, after), system).lonDeg,
    )
    const retrograde = motion < 0
    const limit = definition.combust?.[retrograde ? 1 : 0]
    return {
      id: definition.id,
      name: definition.name,
      native: definition.native,
      colour: definition.colour,
      direction: dir,
      ...position,
      retrograde,
      combust: limit !== undefined && Math.abs(wrapped(sun.lonDeg, position.lonDeg)) < limit,
    }
  })
}

export interface LagnaPosition extends SiderealPosition {
  /** Unit vector in the catalogue frame: where the rising degree sits on the eastern horizon. */
  direction: Vec3
}

/**
 * The Lagna (ascendant): the degree of the ecliptic rising on the eastern
 * horizon at a place and moment. The zenith is built in the true equator of
 * date from apparent sidereal time and rotated into J2000, where it meets the
 * J2000 ecliptic the zodiac is measured on; the rising one of the two
 * crossings is the one to the east.
 */
export function lagna(date: Date, latDeg: number, lonDeg: number, system: AyanamsaSystem): LagnaPosition {
  const time = MakeTime(date)
  const rad = Math.PI / 180
  const ra = (SiderealTime(time) * 15 + lonDeg) * rad
  const dec = latDeg * rad
  const ofDate = new Vector(Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec), time)
  const z = RotateVector(Rotation_EQD_EQJ(time), ofDate)
  const zenith: Vec3 = [z.x, z.y, z.z]

  const e = OBLIQUITY_J2000_DEG * rad
  const eclipticPole: Vec3 = [0, -Math.sin(e), Math.cos(e)]
  const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

  // East is the celestial pole crossed with the zenith.
  const east = cross([0, 0, 1], zenith)
  let rising = cross(zenith, eclipticPole)
  if (dot(rising, east) < 0) rising = [-rising[0], -rising[1], -rising[2]]
  const length = Math.hypot(...rising)
  const direction: Vec3 = [rising[0] / length, rising[1] / length, rising[2] / length]
  return { direction, ...siderealPosition(direction, system) }
}
