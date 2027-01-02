import { StrictMode, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../App.tsx'
import { zenithInCatalogue } from '../lib/orientation.ts'
import { useStarmap } from '../state/store.ts'
import type { PageDefaults } from '../ui/UrlSync.tsx'
import { JYOTISH_DRAWERS } from './drawers.tsx'
import { GrahaPanel } from './GrahaPanel.tsx'
import { useJyotishPositions } from './positions.ts'
import '../index.css'
import '../ui/ui.css'

const DEFAULTS: PageDefaults = { culture: 'indian', zodiac: true, grahas: true }

// Set before the first render so init() loads the nakshatras, not the modern set.
useStarmap.setState({
  skyCulture: DEFAULTS.culture,
  showZodiac: DEFAULTS.zodiac,
  showGrahas: DEFAULTS.grahas,
  cameraMode: 'earth',
})

/** Sine of 5°: the Moon has to be clearly up to be worth opening on. */
const MOON_UP = Math.sin((5 * Math.PI) / 180)

/**
 * Opens facing the Moon when it is up, the first thing anyone checks. A
 * shared link's own camera wins.
 */
function FaceTheMoon() {
  const positions = useStarmap((state) => state.grahaPositions)
  const done = useRef(window.location.hash.includes('cam='))

  useEffect(() => {
    if (done.current || !positions) return
    done.current = true
    const { observerLatDeg, observerLonDeg, skyTime, lookToward } = useStarmap.getState()
    const moon = positions.find((p) => p.id === 'chandra')
    const zenith = zenithInCatalogue(observerLatDeg, observerLonDeg, new Date(skyTime ?? Date.now()))
    if (!moon) return
    const up = moon.direction[0] * zenith[0] + moon.direction[1] * zenith[1] + moon.direction[2] * zenith[2]
    if (up > MOON_UP) lookToward(moon.direction)
  }, [positions])

  return null
}

function JyotishOverlays() {
  const showGrahas = useStarmap((state) => state.showGrahas)
  const module = useJyotishPositions()
  return (
    <>
      {showGrahas && <GrahaPanel module={module} />}
      <FaceTheMoon />
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App drawers={JYOTISH_DRAWERS} defaults={DEFAULTS}>
      <JyotishOverlays />
    </App>
  </StrictMode>,
)
