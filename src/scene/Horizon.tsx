import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { horizonBasis, zenithInCatalogue } from '../lib/orientation.ts'
import { useStarmap } from '../state/store.ts'

/**
 * Earth view's horizon: a level line, the four compass points, and the
 * ground below it dimmed rather than removed, so stars that have set are
 * still there to be found. Built in a local frame (up +Z, north +X, east -Y)
 * and turned into place every frame, since the horizon moves with the clock.
 * Sits inside the catalogue-frame group, so it needs no frame maths of its own.
 */

const RADIUS = 50
const CARDINALS: [string, number][] = [['N', 0], ['E', 90], ['S', 180], ['W', 270]]

export function Horizon() {
  // The tour tells the same story at any hour, so it never stands on a ground
  // that depends on the clock.
  const show = useStarmap(
    (state) => state.showHorizon && state.cameraMode === 'earth' && state.tourStep === null,
  )
  const group = useRef<THREE.Group>(null)

  const line = useMemo(() => {
    const points = Array.from({ length: 257 }, (_, i) => {
      const a = (i / 256) * Math.PI * 2
      return new THREE.Vector3(Math.cos(a) * RADIUS, Math.sin(a) * RADIUS, 0)
    })
    return new THREE.BufferGeometry().setFromPoints(points)
  }, [])

  const ground = useMemo(() => {
    // The lower half of a sphere, turned so its pole points down local -Z.
    const geometry = new THREE.SphereGeometry(RADIUS * 0.98, 48, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
    geometry.rotateX(Math.PI / 2)
    return geometry
  }, [])

  const scratch = useMemo(
    () => ({ zenith: new THREE.Vector3(), pole: new THREE.Vector3(0, 0, 1), west: new THREE.Vector3(), m: new THREE.Matrix4() }),
    [],
  )

  useFrame(() => {
    if (!group.current) return
    const { observerLatDeg, observerLonDeg, skyTime } = useStarmap.getState()
    scratch.zenith.set(...zenithInCatalogue(observerLatDeg, observerLonDeg, new Date(skyTime ?? Date.now())))
    const basis = horizonBasis(scratch.zenith, scratch.pole)
    scratch.west.copy(basis.east).negate()
    scratch.m.makeBasis(basis.north, scratch.west, basis.up)
    group.current.quaternion.setFromRotationMatrix(scratch.m)
  })

  if (!show) return null

  return (
    <group ref={group}>
      <mesh geometry={ground} renderOrder={10} frustumCulled={false}>
        <meshBasicMaterial
          color="#03050a"
          transparent
          opacity={0.62}
          side={THREE.DoubleSide}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
      <line>
        <primitive object={line} attach="geometry" />
        <lineBasicMaterial color="#7d9a8a" transparent opacity={0.7} depthTest={false} depthWrite={false} />
      </line>
      {CARDINALS.map(([label, azDeg]) => {
        const a = (azDeg * Math.PI) / 180
        // Local east is -Y, so azimuth runs clockwise from +X seen from above.
        const position: [number, number, number] = [Math.cos(a) * RADIUS, -Math.sin(a) * RADIUS, RADIUS * 0.02]
        return (
          <Html key={label} position={position} center zIndexRange={[15, 0]} style={{ pointerEvents: 'none' }}>
            <div className="horizon-tag">{label}</div>
          </Html>
        )
      })}
    </group>
  )
}
