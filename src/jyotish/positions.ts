import { useEffect, useState } from 'react'
import { useStarmap } from '../state/store.ts'
import { useSkyMoment } from './moment.ts'

type GrahaModule = typeof import('../lib/grahas.ts')

/**
 * Keeps the grahas and the Lagna current for the page's place and moment.
 * One computation feeds the panel, the sky markers and the charts, so they
 * cannot disagree. astronomy-engine loads here, and only on this page.
 */
export function useJyotishPositions(): GrahaModule | null {
  const [module, setModule] = useState<GrahaModule | null>(null)
  const time = useSkyMoment()
  const ayanamsa = useStarmap((state) => state.ayanamsa)
  const lat = useStarmap((state) => state.observerLatDeg)
  const lon = useStarmap((state) => state.observerLonDeg)

  useEffect(() => {
    void import('../lib/grahas.ts').then(setModule)
  }, [])

  useEffect(() => {
    if (!module) return
    const date = new Date(time)
    useStarmap.setState({
      grahaPositions: module.grahaPositions(date, ayanamsa),
      lagnaPosition: module.lagna(date, lat, lon, ayanamsa),
    })
  }, [module, time, ayanamsa, lat, lon])

  return module
}
