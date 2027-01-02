import { useEffect, useRef } from 'react'
import { DEFAULT_CULTURE } from '../lib/catalog-loader.ts'
import { type UrlState, decodeUrlState, encodeUrlState } from '../lib/url-state.ts'
import { useStarmap } from '../state/store.ts'

/**
 * Keeps the address bar in step with the view.
 *
 * Reads the hash once on load so a shared link opens where it points, then
 * writes back whenever the view settles. Writes use `replaceState`: `pushState`
 * would stack a history entry for every camera move, so Back would step through
 * someone's own panning instead of leaving the app.
 */

/** Quiet period before a change is written, so a drag writes once at the end. */
const WRITE_DELAY_MS = 400

/**
 * What a page opens with. Links record only what differs from it, so each
 * page needs its own: the Jyotish page opens on the nakshatras, with the
 * zodiac and grahas already on.
 */
export interface PageDefaults {
  culture: string
  zodiac: boolean
  grahas: boolean
}

const MAIN_PAGE: PageDefaults = { culture: DEFAULT_CULTURE, zodiac: false, grahas: false }

/** Reads the hash exactly once, before anything else can move the camera. */
export function useInitialUrlState() {
  const applied = useRef(false)
  const catalog = useStarmap((state) => state.catalog)

  useEffect(() => {
    if (applied.current || !catalog) return
    applied.current = true

    const initial = decodeUrlState(window.location.hash)
    if (Object.keys(initial).length === 0) return

    const store = useStarmap.getState()

    // A link that names a view is a deliberate destination, so it wins over the
    // autoplaying intro.
    store.stopTour()

    if (initial.frame) store.set('frame', initial.frame)
    if (initial.unit) store.set('unit', initial.unit)
    if (initial.dissolve !== undefined) store.set('dissolve', initial.dissolve)
    if (initial.years !== undefined) store.set('years', initial.years)
    if (initial.location) {
      const { latDeg, lonDeg, name, timeZone } = initial.location
      store.setObserver(latDeg, lonDeg, { name, timeZone })
    }
    if (initial.ayanamsa) store.set('ayanamsa', initial.ayanamsa)
    // The clock first, so the moment is not then re-read on a new clock.
    if (initial.recordClock) store.set('recordClock', initial.recordClock)
    if (initial.skyTime !== undefined) store.setSkyTime(initial.skyTime)
    if (initial.chart) {
      store.set('openDrawer', 'chart')
      if (initial.chart.title) store.set('chartTitle', initial.chart.title)
    }
    if (initial.brush) {
      store.set('showHrDiagram', true)
      store.setHrBrush(initial.brush)
    }

    if (initial.layers) {
      const { layers } = initial
      if (layers.constellations !== undefined) store.set('showConstellations', layers.constellations)
      if (layers.labels !== undefined) store.set('showLabels', layers.labels)
      if (layers.grid !== undefined) store.set('showGrid', layers.grid)
      if (layers.galaxy !== undefined) store.set('showGalaxy', layers.galaxy)
      if (layers.isolate !== undefined) store.set('isolate', layers.isolate)
      if (layers.faint) void store.enableFaintField()
      if (layers.zodiac !== undefined) store.set('showZodiac', layers.zodiac)
      if (layers.grahas !== undefined) store.set('showGrahas', layers.grahas)
      if (layers.tropical !== undefined) store.set('showTropical', layers.tropical)
    }

    if (initial.star !== undefined) store.select(initial.star)

    const finish = () => {
      const current = useStarmap.getState()

      // Figure ids are culture-scoped: "CMa" means nothing in the Chinese set.
      // A link carrying one from another culture must be ignored rather than
      // left dangling, or the UI offers to clear a selection that is not there.
      if (
        initial.figure &&
        current.catalog?.constellations.some((c) => c.id === initial.figure)
      ) {
        current.setActiveConstellation(initial.figure)
      }

      // Pose last: it must not be overwritten by the mode changes above.
      if (initial.pose) useStarmap.getState().restorePose(initial.pose)
    }

    if (initial.culture && initial.culture !== store.skyCulture) {
      void store.setSkyCulture(initial.culture).then(finish)
    } else {
      finish()
    }
  }, [catalog])
}

/** Writes the view back into the hash once it settles. */
export function UrlSync({ defaults = MAIN_PAGE }: { defaults?: PageDefaults }) {
  useInitialUrlState()

  const state = useStarmap()
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (!state.catalog) return

    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      const next: UrlState = {
        ...(state.skyCulture !== defaults.culture ? { culture: state.skyCulture } : {}),
        ...(state.activeConstellation ? { figure: state.activeConstellation } : {}),
        ...(state.selection ? { star: state.selection.index } : {}),
        ...(state.cameraPose ? { pose: state.cameraPose } : {}),
        ...(state.frame !== 'equatorial' ? { frame: state.frame } : {}),
        ...(state.unit !== 'ly' ? { unit: state.unit } : {}),
        ...(state.dissolve !== 1 ? { dissolve: state.dissolve } : {}),
        // A fixed moment implies its own epoch, so only one of the two is written.
        ...(state.skyTime !== null ? { skyTime: state.skyTime } : state.years !== 0 ? { years: state.years } : {}),
        ...(state.ayanamsa !== 'lahiri' ? { ayanamsa: state.ayanamsa } : {}),
        ...(state.recordClock !== 'zone' ? { recordClock: state.recordClock } : {}),
        ...(state.openDrawer === 'chart' ? { chart: state.chartTitle.trim() ? { title: state.chartTitle.trim() } : {} } : {}),
        ...(state.observerSet
          ? {
              location: {
                latDeg: state.observerLatDeg,
                lonDeg: state.observerLonDeg,
                ...(state.observerName ? { name: state.observerName } : {}),
                timeZone: state.observerTimeZone,
              },
            }
          : {}),
        ...(state.hrBrush ? { brush: state.hrBrush } : {}),
      }

      // Only layers that differ from their defaults, so the common link is short.
      const layers: NonNullable<UrlState['layers']> = {}
      if (!state.showConstellations) layers.constellations = false
      if (!state.showLabels) layers.labels = false
      if (state.showGrid) layers.grid = true
      if (state.showGalaxy) layers.galaxy = true
      if (state.isolate) layers.isolate = true
      if (state.showFaintField) layers.faint = true
      if (state.showZodiac !== defaults.zodiac) layers.zodiac = state.showZodiac
      if (state.showGrahas !== defaults.grahas) layers.grahas = state.showGrahas
      if (state.showTropical) layers.tropical = true
      if (Object.keys(layers).length > 0) next.layers = layers

      const encoded = encodeUrlState(next)
      const hash = encoded ? `#${encoded}` : ''
      if (hash !== window.location.hash) {
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${hash}`)
      }
    }, WRITE_DELAY_MS)

    return () => window.clearTimeout(timer.current)
  }, [state, defaults])

  return null
}
