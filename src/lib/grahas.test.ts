import { describe, expect, it } from 'vitest'
import { grahaPositions } from './grahas.ts'
import { RASHIS } from './jyotish.ts'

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
