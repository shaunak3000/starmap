import { describe, expect, it } from 'vitest'
import { equatorialToCartesian } from './astro.ts'
import {
  AYANAMSA_SYSTEMS,
  NAKSHATRAS,
  RASHIS,
  ayanamsaDeg,
  coincidenceYear,
  equinoxJ2000LonDeg,
  formatEra,
  wrapDegrees,
  eclipticFromEquatorial,
  equatorialFromEcliptic,
  formatDegrees,
  siderealPosition,
} from './jyotish.ts'

const direction = (raHours: number, decDeg: number) => equatorialToCartesian(raHours, decDeg, 1)

describe('ecliptic conversion', () => {
  it('puts the March equinox at 0° and the June solstice at +23.44° declination', () => {
    expect(eclipticFromEquatorial([1, 0, 0]).lonDeg).toBeCloseTo(0, 9)
    const solstice = equatorialFromEcliptic(90, 0)
    expect(Math.asin(solstice[2]) * (180 / Math.PI)).toBeCloseTo(23.4393, 4)
  })

  it('round-trips', () => {
    const back = eclipticFromEquatorial(equatorialFromEcliptic(203.84, -2.05))
    expect(back.lonDeg).toBeCloseTo(203.84, 9)
    expect(back.latDeg).toBeCloseTo(-2.05, 9)
  })
})

describe('ayanamsa', () => {
  it('True Chitra and Lahiri agree to within a few arcminutes, as they should', () => {
    expect(Math.abs(AYANAMSA_SYSTEMS.chitra.j2000Deg - AYANAMSA_SYSTEMS.lahiri.j2000Deg)).toBeLessThan(0.05)
  })

  it('gives the familiar Lahiri value for 2026 and the ~285 CE coincidence', () => {
    expect(ayanamsaDeg('lahiri', 2026)).toBeCloseTo(24.216, 2)
    const zeroYear = 2000 - AYANAMSA_SYSTEMS.lahiri.j2000Deg / (ayanamsaDeg('lahiri', 2001) - ayanamsaDeg('lahiri', 2000))
    expect(zeroYear).toBeGreaterThan(270)
    expect(zeroYear).toBeLessThan(300)
  })
})

describe('siderealPosition', () => {
  it('puts Spica at the start of Tula, in Chitra', () => {
    const spica = siderealPosition(direction(13.41988, -11.16132), 'chitra')
    expect(spica.lonDeg).toBeCloseTo(180, 3)
    expect(NAKSHATRAS[spica.nakshatra].name).toBe('Chitra')
  })

  it('puts Regulus in Simha and Magha, and Aldebaran in Rohini', () => {
    const regulus = siderealPosition(direction(10.13953, 11.96721), 'lahiri')
    expect(RASHIS[regulus.rashi].name).toBe('Simha')
    expect(NAKSHATRAS[regulus.nakshatra].name).toBe('Magha')
    const aldebaran = siderealPosition(direction(4.59868, 16.50930), 'lahiri')
    expect(NAKSHATRAS[aldebaran.nakshatra].name).toBe('Rohini')
  })

  it('numbers padas 1 to 4', () => {
    const start = siderealPosition(equatorialFromEcliptic(AYANAMSA_SYSTEMS.lahiri.j2000Deg + 0.1, 0), 'lahiri')
    expect([start.rashi, start.nakshatra, start.pada]).toEqual([0, 0, 1])
    const late = siderealPosition(equatorialFromEcliptic(AYANAMSA_SYSTEMS.lahiri.j2000Deg + 13.2, 0), 'lahiri')
    expect(late.pada).toBe(4)
  })
})

describe('formatDegrees', () => {
  it('formats to seconds or minutes', () => {
    expect(formatDegrees(24.2301)).toBe('24°13′48″')
    expect(formatDegrees(5.999, false)).toBe('6°00′')
  })
})

describe('precession', () => {
  it('has the equinox at J2000 longitude 0 in 2000 and sliding west', () => {
    expect(equinoxJ2000LonDeg(2000)).toBeCloseTo(0, 9)
    expect(equinoxJ2000LonDeg(2072)).toBeCloseTo(-1.006, 2)
  })

  it('puts the Lahiri coincidence near 285 CE, where the equinox meets sidereal 0', () => {
    const year = coincidenceYear('lahiri')
    expect(year).toBeGreaterThan(285)
    expect(year).toBeLessThan(300)
    expect(wrapDegrees(equinoxJ2000LonDeg(year) - AYANAMSA_SYSTEMS.lahiri.j2000Deg)).toBeCloseTo(0, 6)
  })

  it('wraps angles and names eras', () => {
    expect(wrapDegrees(190)).toBe(-170)
    expect(wrapDegrees(-180)).toBe(180)
    expect(formatEra(2026.4)).toBe('2026 CE')
    expect(formatEra(-1500)).toBe('1501 BCE')
  })
})
