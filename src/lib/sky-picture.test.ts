import { describe, expect, it } from 'vitest'
import { projectToDisc, rimPoint, skyBasis } from './sky-picture.ts'

const basis = skyBasis(18.52, 73.86, new Date(Date.UTC(1990, 4, 17, 3, 42)))
const vec = (v: { x: number; y: number; z: number }): [number, number, number] => [v.x, v.y, v.z]

describe('sky picture projection', () => {
  it('puts the zenith at the centre', () => {
    const p = projectToDisc(vec(basis.up), basis)!
    expect(p.x).toBeCloseTo(0, 9)
    expect(p.y).toBeCloseTo(0, 9)
  })

  it('puts north at the top of the rim and east on the left', () => {
    const north = projectToDisc(vec(basis.north), basis)!
    expect(north.x).toBeCloseTo(0, 9)
    expect(north.y).toBeCloseTo(-1, 9)
    const east = projectToDisc(vec(basis.east), basis)!
    expect(east.x).toBeCloseTo(-1, 9)
    expect(east.y).toBeCloseTo(0, 9)
  })

  it('puts a point just below the eastern horizon on the eastern rim', () => {
    const e = basis.east
    const u = basis.up
    const p = rimPoint([e.x - 0.01 * u.x, e.y - 0.01 * u.y, e.z - 0.01 * u.z], basis)
    expect(p.x).toBeCloseTo(-1, 3)
    expect(p.y).toBeCloseTo(0, 3)
  })

  it('leaves out what is below the horizon', () => {
    expect(projectToDisc([-basis.up.x, -basis.up.y, -basis.up.z], basis)).toBeNull()
  })
})
