import { useStarmap } from '../state/store.ts'
import { FacingHtml } from './FacingHtml.tsx'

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
        <FacingHtml key={p.id} position={p.direction} zIndex={16}>
          <div className="graha-marker">
            <span className="graha-dot" style={{ background: p.colour }} />
            {p.name}
            <span lang="sa" className="graha-marker-native">{p.native}</span>
          </div>
        </FacingHtml>
      ))}
      {lagna && (
        <FacingHtml position={lagna.direction} zIndex={16}>
          <div className="graha-marker graha-marker-lagna">
            <span className="graha-dot graha-dot-lagna" />
            Lagna
            <span lang="sa" className="graha-marker-native">लग्न</span>
          </div>
        </FacingHtml>
      )}
    </group>
  )
}
