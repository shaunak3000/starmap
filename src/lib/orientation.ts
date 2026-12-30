import * as THREE from 'three'
import { DEG2RAD, RAD2DEG, type Vec3, equatorialToCartesian } from './astro.ts'

/**
 * Camera orientation maths, kept free of React so it can be tested.
 *
 * Earth view is framed on a horizon: an observer at some latitude and
 * longitude, at some moment, has a zenith and a north, and dragging moves the
 * view in azimuth and altitude against them, so the horizon stays level. The
 * other modes tumble freely and carry a plain quaternion.
 *
 * Quaternions here are camera orientations in three.js convention: the camera
 * looks down its local -Z with local +Y up.
 */

const DAY_MS = 86_400_000
const J2000_MS = Date.UTC(2000, 0, 1, 12)

/** Greenwich mean sidereal time in degrees (IAU 1982, good to ~0.1 s this century). */
export function greenwichSiderealDeg(date: Date): number {
  const d = (date.getTime() - J2000_MS) / DAY_MS
  const t = d / 36525
  const gmst = 280.46061837 + 360.98564736629 * d + 0.000387933 * t * t
  return ((gmst % 360) + 360) % 360
}

/** Local sidereal time in degrees: the right ascension on the meridian. */
export function localSiderealDeg(date: Date, longitudeDeg: number): number {
  return (((greenwichSiderealDeg(date) + longitudeDeg) % 360) + 360) % 360
}

/**
 * The observer's zenith in the catalogue frame (J2000 equatorial). Precession
 * since J2000 (about 0.35° by now) is ignored; it moves the horizon by less
 * than its own drawn width.
 */
export function zenithInCatalogue(latitudeDeg: number, longitudeDeg: number, date: Date): Vec3 {
  return equatorialToCartesian(localSiderealDeg(date, longitudeDeg) / 15, latitudeDeg, 1)
}

/** A rough longitude from the browser's time zone, until the viewer sets one. */
export function longitudeFromTimeZone(date: Date): number {
  return Math.max(-180, Math.min(180, (-date.getTimezoneOffset() / 60) * 15))
}

export interface HorizonBasis {
  up: THREE.Vector3
  north: THREE.Vector3
  east: THREE.Vector3
}

/**
 * Zenith, north and east as world-space unit vectors, from the zenith and the
 * celestial north pole in world space. At a geographic pole every direction
 * is south (or north), so any horizontal axis serves as "north".
 */
export function horizonBasis(zenith: THREE.Vector3, pole: THREE.Vector3, out?: HorizonBasis): HorizonBasis {
  const basis = out ?? { up: new THREE.Vector3(), north: new THREE.Vector3(), east: new THREE.Vector3() }
  basis.up.copy(zenith).normalize()
  basis.north.copy(pole).addScaledVector(basis.up, -pole.dot(basis.up))
  if (basis.north.lengthSq() < 1e-10) {
    basis.north.set(1, 0, 0).addScaledVector(basis.up, -basis.up.x)
    if (basis.north.lengthSq() < 1e-10) basis.north.set(0, 0, 1).addScaledVector(basis.up, -basis.up.z)
  }
  basis.north.normalize()
  // (east, north, up) is right-handed.
  basis.east.crossVectors(basis.north, basis.up)
  return basis
}

/** Azimuth (from north through east) and altitude, in degrees, of a world direction. */
export function azAltOf(direction: THREE.Vector3, basis: HorizonBasis): { azDeg: number; altDeg: number } {
  const d = direction.clone().normalize()
  const altDeg = Math.asin(THREE.MathUtils.clamp(d.dot(basis.up), -1, 1)) * RAD2DEG
  const azDeg = (Math.atan2(d.dot(basis.east), d.dot(basis.north)) * RAD2DEG + 360) % 360
  return { azDeg, altDeg }
}

const scratch = {
  forward: new THREE.Vector3(),
  up: new THREE.Vector3(),
  right: new THREE.Vector3(),
  matrix: new THREE.Matrix4(),
}

/**
 * The camera orientation that looks along `forward` with `upHint` as near to
 * screen-up as possible. If the two are parallel, any perpendicular up is used.
 */
export function lookRotation(
  forward: THREE.Vector3,
  upHint: THREE.Vector3,
  out = new THREE.Quaternion(),
): THREE.Quaternion {
  const f = scratch.forward.copy(forward).normalize()
  const r = scratch.right.crossVectors(f, upHint)
  if (r.lengthSq() < 1e-10) {
    r.crossVectors(f, Math.abs(f.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0))
  }
  r.normalize()
  const u = scratch.up.crossVectors(r, f)
  // Columns: local +X = right, +Y = up, +Z = backward.
  scratch.matrix.makeBasis(r, u, f.clone().negate())
  return out.setFromRotationMatrix(scratch.matrix)
}

/** The level camera orientation looking at an azimuth and altitude. */
export function horizonRotation(
  azDeg: number,
  altDeg: number,
  basis: HorizonBasis,
  out = new THREE.Quaternion(),
): THREE.Quaternion {
  const az = azDeg * DEG2RAD
  const alt = altDeg * DEG2RAD
  const level = new THREE.Vector3()
    .addScaledVector(basis.north, Math.cos(az))
    .addScaledVector(basis.east, Math.sin(az))
  const forward = level.clone().multiplyScalar(Math.cos(alt)).addScaledVector(basis.up, Math.sin(alt))
  // Up is the zenith tipped back by the altitude, so it never degenerates.
  const up = basis.up.clone().multiplyScalar(Math.cos(alt)).addScaledVector(level, -Math.sin(alt))
  return lookRotation(forward, up, out)
}

/** Old share links stored yaw and pitch about world +Y; this is the same view. */
export function yawPitchToQuaternion(yaw: number, pitch: number, out = new THREE.Quaternion()): THREE.Quaternion {
  const forward = new THREE.Vector3(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw))
  return lookRotation(forward, new THREE.Vector3(0, 1, 0), out)
}
