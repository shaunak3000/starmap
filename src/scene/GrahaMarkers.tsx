import { Html } from '@react-three/drei'
import { useStarmap } from '../state/store.ts'

/**
 * The grahas as markers on the sky shell, where the planetarium view sees
 * them among the stars. Positions come from the graha panel.
 */
export function GrahaMarkers() {
  const show = useStarmap((state) => state.showGrahas)
  const positions = useStarmap((state) => state.grahaPositions)
  const lagna = useStarmap((state) => state.lagnaPosition)
  const radius = useStarmap((state) => state.sphereRadiusPc)

  if (!show || !positions) return null

  return (
    <group scale={radius}>
      {positions.map((p) => (
        <Html key={p.id} position={p.direction} center zIndexRange={[16, 0]} style={{ pointerEvents: 'none' }}>
          <div className="graha-marker">
            <span className="graha-dot" style={{ background: p.colour }} />
            {p.name}
          </div>
        </Html>
      ))}
      {lagna && (
        <Html position={lagna.direction} center zIndexRange={[16, 0]} style={{ pointerEvents: 'none' }}>
          <div className="graha-marker graha-marker-lagna">
            <span className="graha-dot graha-dot-lagna" />
            Lagna
          </div>
        </Html>
      )}
    </group>
  )
}
