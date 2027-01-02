import { type ReactNode, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'

/** A little past side-on, so a label never flickers at the very edge of view. */
const MIN_FACING = 0.05

/**
 * A DOM label pinned to a point in the scene, hidden whenever that point lies
 * behind the camera. drei's own check is skipped when the label's projected
 * position has not moved, and with the camera at the centre of the label
 * shell a label straight behind projects onto the same spot as one straight
 * ahead, so far-side names used to show among near-side ones.
 */
export function FacingHtml({
  position,
  zIndex = 14,
  children,
}: {
  position: [number, number, number]
  zIndex?: number
  children: ReactNode
}) {
  const group = useRef<THREE.Group>(null)
  const node = useRef<HTMLDivElement>(null)
  const scratch = useMemo(() => ({ at: new THREE.Vector3(), eye: new THREE.Vector3(), ahead: new THREE.Vector3() }), [])

  useFrame(({ camera }) => {
    if (!group.current || !node.current) return
    group.current.getWorldPosition(scratch.at)
    camera.getWorldPosition(scratch.eye)
    camera.getWorldDirection(scratch.ahead)
    const facing = scratch.at.sub(scratch.eye).normalize().dot(scratch.ahead) > MIN_FACING
    node.current.style.visibility = facing ? '' : 'hidden'
  })

  return (
    <group ref={group} position={position}>
      <Html center zIndexRange={[zIndex, 0]} style={{ pointerEvents: 'none' }}>
        <div ref={node}>{children}</div>
      </Html>
    </group>
  )
}
