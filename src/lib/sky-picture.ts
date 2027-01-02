import * as THREE from 'three'
import type { Vec3 } from './astro.ts'
import { type HorizonBasis, horizonBasis, zenithInCatalogue } from './orientation.ts'

/**
 * The whole visible sky as a disc, the way a printed sky chart shows it:
 * zenith at the centre, horizon at the rim, north up and east on the left
 * (you are lying on your back, head to the north, looking up).
 * Stereographic, so figures near the horizon keep their shapes.
 */

export function skyBasis(latDeg: number, lonDeg: number, date: Date): HorizonBasis {
  return horizonBasis(new THREE.Vector3(...zenithInCatalogue(latDeg, lonDeg, date)), new THREE.Vector3(0, 0, 1))
}

/** Unit-disc coordinates of a catalogue-frame direction, or null if it is below the horizon. */
export function projectToDisc(direction: Vec3, basis: HorizonBasis): { x: number; y: number } | null {
  const [x, y, z] = direction
  const length = Math.hypot(x, y, z)
  const up = (basis.up.x * x + basis.up.y * y + basis.up.z * z) / length
  if (up < 0) return null
  const north = (basis.north.x * x + basis.north.y * y + basis.north.z * z) / length
  const east = (basis.east.x * x + basis.east.y * y + basis.east.z * z) / length
  const alt = Math.asin(Math.min(1, up))
  const r = Math.tan((Math.PI / 2 - alt) / 2)
  const az = Math.atan2(east, north)
  return { x: -r * Math.sin(az), y: -r * Math.cos(az) }
}

/** Where a direction's compass bearing meets the rim, whatever its altitude: for the Lagna, which sits on the horizon. */
export function rimPoint(direction: Vec3, basis: HorizonBasis): { x: number; y: number } {
  const [x, y, z] = direction
  const north = basis.north.x * x + basis.north.y * y + basis.north.z * z
  const east = basis.east.x * x + basis.east.y * y + basis.east.z * z
  const az = Math.atan2(east, north)
  return { x: -Math.sin(az), y: -Math.cos(az) }
}
