import { useEffect, useMemo } from 'react'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import {
  AYANAMSA_SYSTEMS,
  NAKSHATRAS,
  NAKSHATRA_DEG,
  PADA_DEG,
  RASHIS,
  RASHI_DEG,
  decimalYear,
  equatorialFromEcliptic,
  equinoxJ2000LonDeg,
  wrapDegrees,
} from '../lib/jyotish.ts'
import { useStarmap } from '../state/store.ts'

/**
 * The Jyotish sidereal zodiac drawn on the sky: the ecliptic, a band either
 * side of it, rashi boundaries above the line and nakshatra boundaries below,
 * with pada ticks on the line itself. It sits on the same shell the collapsed
 * sky does, so from Earth it lies over the real stars, and at zero depth the
 * stars land on it.
 */

/** Half-width of the band, in degrees of ecliptic latitude. */
const BAND_DEG = 8
const PADA_TICK_DEG = 1.2
/** Where labels sit, either side of the ecliptic. */
const LABEL_LAT_DEG = 4.5
/** Tropical boundaries overshoot the band so the two zodiacs read apart. */
const TROPICAL_OVERSHOOT_DEG = 2.5

function segments(pairs: [number, number, number, number][]): THREE.BufferGeometry {
  const positions: number[] = []
  for (const [lon1, lat1, lon2, lat2] of pairs) {
    positions.push(...equatorialFromEcliptic(lon1, lat1), ...equatorialFromEcliptic(lon2, lat2))
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  return geometry
}

/** A circle of constant ecliptic latitude, as line segments. */
function parallel(latDeg: number, steps = 360): [number, number, number, number][] {
  return Array.from({ length: steps }, (_, i) => [
    (i * 360) / steps, latDeg, ((i + 1) * 360) / steps, latDeg,
  ])
}

/** A boundary across the band at one ecliptic longitude, broken into short arcs. */
function meridian(lonDeg: number, fromLat: number, toLat: number): [number, number, number, number][] {
  const steps = 8
  return Array.from({ length: steps }, (_, i) => [
    lonDeg, fromLat + ((toLat - fromLat) * i) / steps,
    lonDeg, fromLat + ((toLat - fromLat) * (i + 1)) / steps,
  ])
}

export function SiderealZodiac() {
  const show = useStarmap((state) => state.showZodiac)
  const system = useStarmap((state) => state.ayanamsa)
  const radius = useStarmap((state) => state.sphereRadiusPc)
  const showTropical = useStarmap((state) => state.showTropical)
  const years = useStarmap((state) => state.years)
  const start = AYANAMSA_SYSTEMS[system].j2000Deg

  // The sidereal zodiac is fixed to the stars; the equinox is what moves.
  const equinox = equinoxJ2000LonDeg(decimalYear(new Date()) + years)
  const tropical = useMemo(() => {
    if (!showTropical) return null
    const edge = BAND_DEG + TROPICAL_OVERSHOOT_DEG
    const signs = Array.from({ length: 12 }, (_, i) => meridian(equinox + i * RASHI_DEG, -edge, edge)).flat()
    // The ayanamsa itself: the stretch of ecliptic between equinox and sidereal 0°.
    const gap = wrapDegrees(start - equinox)
    const steps = Math.max(1, Math.ceil(Math.abs(gap)))
    const arc = Array.from({ length: steps }, (_, i): [number, number, number, number][] => {
      const a = equinox + (gap * i) / steps
      const b = equinox + (gap * (i + 1)) / steps
      return [[a, 0.35, b, 0.35], [a, -0.35, b, -0.35]]
    }).flat()
    return { signs: segments(signs), arc: segments(arc), label: equatorialFromEcliptic(equinox, edge + 1.5) }
  }, [showTropical, equinox, start])

  useEffect(() => () => {
    tropical?.signs.dispose()
    tropical?.arc.dispose()
  }, [tropical])

  const geometry = useMemo(() => {
    const rashis = Array.from({ length: 12 }, (_, i) => meridian(start + i * RASHI_DEG, 0, BAND_DEG)).flat()
    const nakshatras = Array.from({ length: 27 }, (_, i) => meridian(start + i * NAKSHATRA_DEG, -BAND_DEG, 0)).flat()
    const padas = Array.from({ length: 108 }, (_, i): [number, number, number, number] => [
      start + i * PADA_DEG, -PADA_TICK_DEG, start + i * PADA_DEG, 0,
    ])
    return {
      ecliptic: segments(parallel(0)),
      edges: segments([...parallel(BAND_DEG), ...parallel(-BAND_DEG)]),
      boundaries: segments([...rashis, ...nakshatras]),
      padas: segments(padas),
    }
  }, [start])

  useEffect(() => () => Object.values(geometry).forEach((g) => g.dispose()), [geometry])

  const labels = useMemo(
    () => ({
      rashis: RASHIS.map((rashi, i) => ({
        ...rashi,
        position: equatorialFromEcliptic(start + (i + 0.5) * RASHI_DEG, LABEL_LAT_DEG),
      })),
      nakshatras: NAKSHATRAS.map((nakshatra, i) => ({
        ...nakshatra,
        position: equatorialFromEcliptic(start + (i + 0.5) * NAKSHATRA_DEG, -LABEL_LAT_DEG),
      })),
    }),
    [start],
  )

  if (!show) return null

  const line = (opacity: number) => (
    <lineBasicMaterial color="#e8a33d" transparent opacity={opacity} depthWrite={false} depthTest={false} />
  )

  return (
    <group scale={radius}>
      <lineSegments geometry={geometry.ecliptic} frustumCulled={false}>{line(0.7)}</lineSegments>
      <lineSegments geometry={geometry.edges} frustumCulled={false}>{line(0.22)}</lineSegments>
      <lineSegments geometry={geometry.boundaries} frustumCulled={false}>{line(0.5)}</lineSegments>
      <lineSegments geometry={geometry.padas} frustumCulled={false}>{line(0.4)}</lineSegments>

      {tropical && (
        <>
          <lineSegments geometry={tropical.signs} frustumCulled={false}>
            <lineBasicMaterial color="#7cc6ff" transparent opacity={0.55} depthWrite={false} depthTest={false} />
          </lineSegments>
          <lineSegments geometry={tropical.arc} frustumCulled={false}>
            <lineBasicMaterial color="#7cc6ff" transparent opacity={0.9} depthWrite={false} depthTest={false} />
          </lineSegments>
          <Html position={tropical.label} center zIndexRange={[15, 0]} style={{ pointerEvents: 'none' }}>
            <div className="zodiac-tag zodiac-equinox">
              March equinox
              <span>tropical 0°</span>
            </div>
          </Html>
        </>
      )}

      {labels.rashis.map((rashi) => (
        <Html key={rashi.name} position={rashi.position} center zIndexRange={[14, 0]} style={{ pointerEvents: 'none' }}>
          <div className="zodiac-tag zodiac-rashi" title={rashi.western}>
            {rashi.name}
            <span>{rashi.native}</span>
          </div>
        </Html>
      ))}
      {labels.nakshatras.map((nakshatra) => (
        <Html key={nakshatra.name} position={nakshatra.position} center zIndexRange={[14, 0]} style={{ pointerEvents: 'none' }}>
          <div className="zodiac-tag zodiac-nakshatra">
            {nakshatra.name}
            <span>{nakshatra.native}</span>
          </div>
        </Html>
      ))}
    </group>
  )
}
