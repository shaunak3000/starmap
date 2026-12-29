import { describe, expect, it } from 'vitest'
import { iauConstellationFor, projectToImage, projectionFor } from './sky-images.ts'

describe('projectToImage', () => {
  const field = { raDeg: 83.8, decDeg: 1, fovDeg: 30, projection: 'TAN' as const }

  it('puts the field centre in the middle', () => {
    const p = projectToImage(83.8, 1, field)!
    expect(p.x).toBeCloseTo(0.5, 9)
    expect(p.y).toBeCloseTo(0.5, 9)
  })

  it('puts east on the left and north at the top, as the sky looks from Earth', () => {
    expect(projectToImage(90, 1, field)!.x).toBeLessThan(0.5)
    expect(projectToImage(83.8, 10, field)!.y).toBeLessThan(0.5)
  })

  it('puts a point at half the field width on the edge', () => {
    // On the equator, 15 deg east under a gnomonic projection is tan(15 deg)
    // in plane units, slightly more than 15 deg of the fov.
    const p = projectToImage(98.8, 0, { ...field, decDeg: 0 })!
    expect(p.x).toBeCloseTo(0.5 - Math.tan((15 * Math.PI) / 180) / ((30 * Math.PI) / 180), 6)
  })

  it('drops points behind the projection', () => {
    expect(projectToImage(263.8, -1, field)).toBeNull()
  })

  it('handles the RA wrap', () => {
    const p = projectToImage(359, 0, { raDeg: 1, decDeg: 0, fovDeg: 10, projection: 'TAN' })!
    expect(p.x).toBeGreaterThan(0.5)
  })

  it('keeps a stereographic field usable far from centre', () => {
    const wide = { raDeg: 150, decDeg: -15, fovDeg: 140, projection: 'STG' as const }
    expect(projectToImage(200, -15, wide)).not.toBeNull()
  })
})

describe('projectionFor', () => {
  it('switches to stereographic for very wide fields', () => {
    expect(projectionFor(30)).toBe('TAN')
    expect(projectionFor(120)).toBe('STG')
  })
})

describe('iauConstellationFor', () => {
  it('uses a modern figure as its own constellation', () => {
    expect(iauConstellationFor('modern', 'Ori', [])).toBe('Ori')
  })

  it("takes the constellation most of another culture's figure lies in", () => {
    expect(iauConstellationFor('indian', '05', ['Ori', 'Ori', 'Tau'])).toBe('Ori')
  })
})
