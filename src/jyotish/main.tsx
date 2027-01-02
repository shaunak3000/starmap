import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../App.tsx'
import { useStarmap } from '../state/store.ts'
import type { PageDefaults } from '../ui/UrlSync.tsx'
import { JyotishBar, JyotishHud, JyotishIntro, useFaceWhatMatters, useGuessedPlace } from './chrome.tsx'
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
  earthBound: true,
})

function JyotishOverlays() {
  const showGrahas = useStarmap((state) => state.showGrahas)
  const module = useJyotishPositions()
  useGuessedPlace()
  useFaceWhatMatters(module)
  return (
    <>
      {showGrahas && <GrahaPanel module={module} />}
      <JyotishIntro />
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App
      drawers={JYOTISH_DRAWERS}
      defaults={DEFAULTS}
      pageClass="jyotish-page"
      loadingText="Loading the sky…"
      topBar={<JyotishBar />}
      hud={<JyotishHud />}
    >
      <JyotishOverlays />
    </App>
  </StrictMode>,
)
