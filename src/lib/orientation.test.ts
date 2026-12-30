import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import {
  azAltOf,
  greenwichSiderealDeg,
  horizonBasis,
  horizonRotation,
  localSiderealDeg,
  lookRotation,
  yawPitchToQuaternion,
  zenithInCatalogue,
} from './orientation.ts'

const forwardOf = (q: THREE.Quaternion) => new THREE.Vector3(0, 0, -1).applyQuaternion(q)
const upOf = (q: THREE.Quaternion) => new THREE.Vector3(0, 1, 0).applyQuaternion(q)
const rightOf = (q: THREE.Quaternion) => new THREE.Vector3(1, 0, 0).applyQuaternion(q)

describe('sidereal time', () => {
  it('matches the J2000 reference value', () => {
    expect(greenwichSiderealDeg(new Date(Date.UTC(2000, 0, 1, 12)))).toBeCloseTo(280.46062, 4)
  })

  it('gains about 3m56s a day on the clock', () => {
    const a = greenwichSiderealDeg(new Date(Date.UTC(2026, 0, 1)))
    const b = greenwichSiderealDeg(new Date(Date.UTC(2026, 0, 2)))
    expect((((b - a) % 360) + 360) % 360).toBeCloseTo(0.9856, 3)
  })

  it('adds longitude east', () => {
    const date = new Date(Date.UTC(2026, 5, 1))
    expect(localSiderealDeg(date, 90)).toBeCloseTo((greenwichSiderealDeg(date) + 90) % 360, 9)
  })
})

describe('horizon', () => {
  const date = new Date(Date.UTC(2026, 11, 30, 3))

  it('puts the zenith at the observer latitude in declination', () => {
    const [, , z] = zenithInCatalogue(40, -75, date)
    expect(Math.asin(z) * (180 / Math.PI)).toBeCloseTo(40, 9)
  })

  it('finds the celestial pole due north at an altitude equal to the latitude', () => {
    const zenith = new THREE.Vector3(...zenithInCatalogue(40, -75, date))
    const pole = new THREE.Vector3(0, 0, 1)
    const basis = horizonBasis(zenith, pole)
    const { azDeg, altDeg } = azAltOf(pole, basis)
    expect(altDeg).toBeCloseTo(40, 6)
    expect(Math.min(azDeg, 360 - azDeg)).toBeCloseTo(0, 6)
  })

  it('keeps east 90° clockwise from north, seen from above', () => {
    const basis = horizonBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1))
    expect(azAltOf(basis.east, basis).azDeg).toBeCloseTo(90, 6)
  })

  it('stays level: screen-right never tips out of the horizon plane', () => {
    const basis = horizonBasis(new THREE.Vector3(0.3, 0.8, 0.2), new THREE.Vector3(0, 0, 1))
    for (const [az, alt] of [[0, 0], [37, 62], [200, -45], [310, 89.9], [90, -89.9]]) {
      const q = horizonRotation(az, alt, basis)
      expect(rightOf(q).dot(basis.up)).toBeCloseTo(0, 9)
      expect(upOf(q).dot(basis.up)).toBeGreaterThan(0)
      const back = azAltOf(forwardOf(q), basis)
      expect(back.altDeg).toBeCloseTo(alt, 6)
      if (Math.abs(alt) < 89) expect(back.azDeg).toBeCloseTo(az, 6)
    }
  })
})

describe('lookRotation', () => {
  it('looks where asked with up as close to the hint as it can', () => {
    const forward = new THREE.Vector3(1, 0.2, -0.3).normalize()
    const q = lookRotation(forward, new THREE.Vector3(0, 1, 0))
    expect(forwardOf(q).distanceTo(forward)).toBeLessThan(1e-9)
    expect(upOf(q).dot(forward)).toBeCloseTo(0, 9)
    expect(upOf(q).y).toBeGreaterThan(0.9)
  })

  it('survives looking straight along the up hint', () => {
    const q = lookRotation(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0))
    expect(forwardOf(q).y).toBeCloseTo(1, 9)
    expect(Number.isFinite(q.w)).toBe(true)
  })
})

describe('yawPitchToQuaternion', () => {
  it('reads the old default pose (yaw pi, pitch 0) as looking down -Z, upright', () => {
    const q = yawPitchToQuaternion(Math.PI, 0)
    expect(forwardOf(q).z).toBeCloseTo(-1, 9)
    expect(upOf(q).y).toBeCloseTo(1, 9)
  })
})
