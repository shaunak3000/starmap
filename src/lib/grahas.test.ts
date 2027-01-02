import { describe, expect, it } from 'vitest'
import { SiderealTime } from 'astronomy-engine'
import { grahaPositions, lagna } from './grahas.ts'
import { RASHIS, ayanamsaDeg, decimalYear } from './jyotish.ts'

const at = (iso: string) => Object.fromEntries(grahaPositions(new Date(iso), 'lahiri').map((g) => [g.id, g]))

describe('grahaPositions', () => {
  it('puts the Sun into sidereal Makara on 14 January 2026 (Makar Sankranti)', () => {
    expect(RASHIS[at('2026-01-14T00:00:00Z').surya.rashi].name).toBe('Dhanu')
    expect(RASHIS[at('2026-01-15T00:00:00Z').surya.rashi].name).toBe('Makara')
  })

  it('has Rahu in Kumbha and Ketu in Simha through 2026, both always retrograde', () => {
    const g = at('2026-03-01T00:00:00Z')
    expect(RASHIS[g.rahu.rashi].name).toBe('Kumbha')
    expect(RASHIS[g.ketu.rashi].name).toBe('Simha')
    expect(g.rahu.retrograde && g.ketu.retrograde).toBe(true)
  })

  it('has Shani in Meena in 2026', () => {
    expect(RASHIS[at('2026-06-01T00:00:00Z').shani.rashi].name).toBe('Meena')
  })

  it('never marks the Sun itself combust, and the Moon at new moon is', () => {
    // New moon, 2026-01-18 19:52 UTC.
    const g = at('2026-01-18T19:52:00Z')
    expect(g.surya.combust).toBe(false)
    expect(g.chandra.combust).toBe(true)
  })
})

describe('lagna', () => {
  /** The textbook ascendant formula, worked in the equinox of date, as an independent check. */
  function tropicalAscendant(date: Date, latDeg: number, lonDeg: number): number {
    const rad = Math.PI / 180
    const t = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / 86_400_000 / 36525
    const eps = (23.4392911 - 0.0130042 * t) * rad
    const ramc = (SiderealTime(date) * 15 + lonDeg) * rad
    const asc = Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(latDeg * rad) * Math.sin(eps)))
    return ((asc / rad) % 360 + 360) % 360
  }

  it('agrees with the textbook formula, less the ayanamsa, anywhere and any time', () => {
    const cases: [string, number, number][] = [
      ['1990-05-17T03:42:00Z', 18.52, 73.86],
      ['2027-01-01T12:00:00Z', 40.71, -74.01],
      ['1955-11-30T21:15:00Z', -33.87, 151.21],
      ['2010-06-21T00:00:00Z', 60.17, 24.94],
    ]
    for (const [iso, lat, lon] of cases) {
      const date = new Date(iso)
      const expected = tropicalAscendant(date, lat, lon) - ayanamsaDeg('lahiri', decimalYear(date))
      const got = lagna(date, lat, lon, 'lahiri').lonDeg
      const diff = ((got - expected + 540) % 360) - 180
      expect(Math.abs(diff)).toBeLessThan(0.05)
    }
  })

  it('sweeps all twelve rashis in a day', () => {
    const seen = new Set<number>()
    for (let h = 0; h < 24; h += 0.5) {
      seen.add(lagna(new Date(Date.UTC(2027, 0, 1) + h * 3_600_000), 18.52, 73.86, 'lahiri').rashi)
    }
    expect(seen.size).toBe(12)
  })
})
