import { create } from 'zustand'
import { CATALOGUE_RADIUS_PC, type FieldTier } from '../lib/catalog-format.ts'
import type { LabelCandidate } from '../scene/labels.ts'
import { longitudeFromTimeZone } from '../lib/orientation.ts'
import { type RecordClock, clockFor, formatWall, isTimeZone } from '../lib/zoned-time.ts'
import {
  DEFAULT_CULTURE,
  type LoadedCatalog,
  loadCatalog,
  loadConstellations,
  loadFieldTier,
} from '../lib/catalog-loader.ts'
import { constellationSkyFrame, constellationVantage } from '../lib/constellation-view.ts'
import { galacticToEquatorial } from '../lib/astro.ts'
import { galacticCentre } from '../lib/galaxy.ts'
import { type AyanamsaSystem, decimalYear } from '../lib/jyotish.ts'
import type { GrahaPosition, LagnaPosition } from '../lib/grahas.ts'

/**
 * How star size is derived.
 *
 * `apparent` is the physically honest mode: brightness falls off with distance,
 * so stars swell as you approach them. `map` fixes size by absolute magnitude
 * so the structure stays legible from any range.
 */
export type SizeMode = 'apparent' | 'map'

export type CameraMode = 'orbit' | 'fly' | 'earth'

export type ReferenceFrame = 'equatorial' | 'galactic'

export type DistanceUnit = 'pc' | 'ly'

export interface Selection {
  /** Index into tier 0. */
  index: number
}

/**
 * A request for the camera to travel somewhere, in catalogue (data-space)
 * coordinates. The token lets the rig notice repeat requests for the same spot.
 */
export interface FocusRequest {
  /** Omit to keep the current focus point — used by view presets. */
  position?: [number, number, number]
  /** Omit to keep the current range. */
  distance?: number
  /** Unit direction from the target toward the camera, in data space. */
  lookFrom?: [number, number, number]
  /** Field of view to zoom to, in degrees; omit to keep the current one. */
  fov?: number
  token: number
}

/** Canonical viewing angles, relative to whichever frame is active. */
export type ViewPreset = 'top' | 'edge'

/** A rectangle brushed on the HR diagram, in catalogue units. */
export interface HrBrush {
  ciMin: number
  ciMax: number
  magMin: number
  magMax: number
}

/**
 * Where the camera is and which way it faces, in the rig's own terms.
 *
 * Published by the rig once motion settles so the URL can capture a view, and
 * consumed back on load to restore one. Kept in rig terms rather than as a
 * world matrix because that is what restores exactly.
 */
export interface CameraPose {
  mode: CameraMode
  /** Focus point in catalogue coordinates. */
  target: [number, number, number]
  distance: number
  /** World-space camera orientation quaternion [x, y, z, w]. */
  orientation: [number, number, number, number]
  fov: number
}

/** The latitude the visibility notes already assume for northern viewers. */
const DEFAULT_OBSERVER_LAT_DEG = 40

export type DrawerId =
  | 'view' | 'time' | 'layers' | 'figures' | 'display' | 'about' | 'moment' | 'jyotish' | 'chart'

const OBSERVER_KEY = 'starmap.observer'

/**
 * A place set once is remembered, on both pages (they share an origin), so a
 * visitor does not have to enter it again. Private browsing can refuse storage;
 * the default then applies.
 */
/** Where Earth view stands: a point, and when it came from the town list, its name and time zone. */
export interface ObserverPlace {
  latDeg: number
  lonDeg: number
  name?: string
  timeZone?: string
}

function readObserver(): ObserverPlace | null {
  try {
    const stored = JSON.parse(window.localStorage.getItem(OBSERVER_KEY) ?? 'null')
    if (Number.isFinite(stored?.latDeg) && Number.isFinite(stored?.lonDeg)) return stored
  } catch {
    // Fall through to the default.
  }
  return null
}

function persistObserver(place: ObserverPlace): void {
  try {
    window.localStorage.setItem(OBSERVER_KEY, JSON.stringify(place))
  } catch {
    // Not remembered; this session still uses it.
  }
}

const storedObserver = readObserver()

type ClockInputs = Pick<StarmapState, 'recordClock' | 'observerTimeZone' | 'observerLonDeg'>

/**
 * When the clock a time is read in changes (a new place, or a new record
 * clock), keep what the clock says rather than the instant, and say so.
 */
function keepClockReading(
  state: ClockInputs & Pick<StarmapState, 'skyTime'>,
  next: Partial<ClockInputs>,
): Partial<StarmapState> {
  if (state.skyTime === null) return {}
  const before = clockFor(state.recordClock, state.observerTimeZone, state.observerLonDeg)
  const after = { ...state, ...next }
  const wall = before.toWall(state.skyTime)
  const skyTime = clockFor(after.recordClock, after.observerTimeZone, after.observerLonDeg).toUtc(wall)
  if (skyTime === state.skyTime) return {}
  return {
    skyTime,
    years: decimalYear(new Date(skyTime)) - decimalYear(new Date()),
    momentNote: `Kept ${formatWall(wall, false).split(', ')[1]} as the local time.`,
  }
}

function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

/** Shell radius used when no figure is driving it. */
export const DEFAULT_SPHERE_RADIUS_PC = 120

interface StarmapState {
  catalog: LoadedCatalog | null
  loading: boolean
  error: string | null

  /** The faint field, fetched only when the user asks for it. */
  /** The faint field: AT-HYG's t2, then each Gaia DR4 deep-field part as it lands. Empty until enabled. */
  fieldTiers: FieldTier[]
  fieldLoading: boolean

  sizeMode: SizeMode
  cameraMode: CameraMode
  frame: ReferenceFrame
  unit: DistanceUnit

  /** Exposure multiplier applied to star brightness. */
  exposure: number
  /** Bloom intensity; 0 disables the pass. */
  bloom: number
  /** Upper distance bound on rendered stars, in parsecs. */
  maxDistancePc: number

  showConstellations: boolean
  showGrid: boolean
  showFaintField: boolean
  showLabels: boolean
  /** Schematic Milky Way: modelled structure, not catalogue data. */
  showGalaxy: boolean
  /** Hide everything except the current selection. */
  isolate: boolean
  /** Jyotish sidereal zodiac: rashis, nakshatras and padas along the ecliptic. */
  showZodiac: boolean
  ayanamsa: AyanamsaSystem
  /** The tropical zodiac and equinox beside the sidereal one, moving with the epoch. */
  showTropical: boolean
  /** Sun, Moon, planets and lunar nodes for the sky's moment. */
  showGrahas: boolean
  /**
   * The moment the sky is shown for, in ms since 1970; null follows the clock.
   * The horizon, the grahas and (through `years`) the stars all use it.
   */
  skyTime: number | null
  /** Sets the moment, and the epoch offset with it so the stars agree. */
  setSkyTime: (ms: number | null) => void
  /** Which clock a typed time is read in: the place's zone unless the record says otherwise. */
  recordClock: RecordClock
  setRecordClock: (clock: RecordClock) => void
  /** Said once after a place or clock change kept the typed clock reading. */
  momentNote: string | null
  /** Bumped when the viewer enters a new place or time, so the page can turn to face it. */
  reorientRequest: number
  /** On the Jyotish page the viewer stays on Earth: star search turns the view instead of flying. */
  earthBound: boolean
  /** The grahas panel can fold to a button without taking the grahas off the sky. */
  grahaPanelOpen: boolean
  /** Computed on the Jyotish page once astronomy-engine has loaded. */
  grahaPositions: GrahaPosition[] | null
  /** The rising degree for the place and moment, computed alongside. */
  lagnaPosition: LagnaPosition | null
  /** The chart sheet's title, e.g. whose birth chart it is. */
  chartTitle: string
  /** Turns the planetarium view toward a direction in data space. */
  lookToward: (direction: [number, number, number]) => void
  /** Current grid cell size in parsecs, published by AxisGrid. */
  gridStepPc: number
  /** Epoch offset from today, in years. Drives proper motion. */
  years: number
  /** Active HR-diagram selection; null when nothing is brushed. */
  hrBrush: HrBrush | null
  showHrDiagram: boolean
  /** The one control drawer open beside the icon rail, if any. */
  openDrawer: DrawerId | null
  /** Star labels awaiting placement, published by the active figure. */
  labelCandidates: LabelCandidate[]

  selection: Selection | null
  hovered: number | null
  /** Abbreviation of the focused constellation, if any. */
  activeConstellation: string | null
  /** 0 = figure projected on the celestial sphere, 1 = true 3D positions. */
  dissolve: number
  /**
   * Radius of the shell stars collapse onto at dissolve 0. Tracks the figure
   * being revealed, so collapsing rescales the sky instead of shrinking it into
   * a distant marble.
   */
  sphereRadiusPc: number

  focusRequest: FocusRequest | null
  /** Index of the running tour step, or null when no tour is playing. */
  tourStep: number | null
  /** Which sky culture's figures are drawn. */
  skyCulture: string
  cultureLoading: boolean
  /** Which hemisphere visibility summaries are quoted for. */
  viewerNorth: boolean
  /** Where Earth view stands, for its horizon. */
  observerLatDeg: number
  observerLonDeg: number
  /** The town, when picked from the list; null for typed coordinates. */
  observerName: string | null
  /**
   * The place's IANA time zone, so a date and time entered there mean local
   * clock time there. Falls back to the browser's own zone.
   */
  observerTimeZone: string
  /** True once the viewer has set a place, rather than the time-zone guess. */
  observerSet: boolean
  /** Draw the horizon and dim the ground in Earth view. */
  showHorizon: boolean
  setObserver: (latDeg: number, lonDeg: number, details?: { name?: string; timeZone?: string }) => void
  /** Metres-per-second equivalent for fly mode, in parsecs per second. */
  flySpeed: number
  /** Live camera distance from the Sun, mirrored out of the rig for the HUD. */
  cameraDistancePc: number
  /** Settled camera pose, published by the rig for the URL to capture. */
  cameraPose: CameraPose | null
  /** A pose to restore; the rig consumes it once and snaps to it. */
  poseRequest: (CameraPose & { token: number }) | null
  /** Bumped to roll Orbit or Fly back upright; the rig watches it. */
  levelRequest: number
  /** Rolling frame rate, published by FrameMeter. */
  fps: number

  init: () => Promise<void>
  enableFaintField: () => Promise<void>
  set: <K extends keyof StarmapState>(key: K, value: StarmapState[K]) => void
  select: (index: number | null) => void
  setActiveConstellation: (id: string | null) => void
  focusOn: (
    position: [number, number, number],
    distance?: number,
    lookFrom?: [number, number, number],
  ) => void
  /** Flies side-on to a figure and expands it to true distances. */
  revealConstellation: (id: string) => void
  /** Turns Earth view to a figure and zooms to frame it: the sky as we see it. */
  viewConstellationFromEarth: (id: string) => void
  /** Flies to a face-on view of the modelled Galaxy, centred on the Centre. */
  viewGalaxy: () => void
  /** Swings to a canonical angle without changing what is being looked at. */
  orientView: (preset: ViewPreset) => void
  /** Back to the opening view: standing on the Sun, looking out. */
  resetView: () => void
  /** Swaps which culture's figures are drawn over the same stars. */
  setSkyCulture: (cultureId: string) => Promise<void>
  /** Sets or clears the HR-diagram selection. */
  setHrBrush: (brush: HrBrush | null) => void
  startTour: () => void
  stopTour: () => void
  setTourStep: (step: number) => void
  /** Restores a previously captured view, e.g. from a shared link. */
  restorePose: (pose: CameraPose) => void
}

export const useStarmap = create<StarmapState>((set, get) => ({
  catalog: null,
  loading: true,
  error: null,

  fieldTiers: [],
  fieldLoading: false,

  sizeMode: 'apparent',
  cameraMode: 'earth',
  frame: 'equatorial',
  unit: 'ly',

  exposure: 1,
  bloom: 0.6,
  maxDistancePc: CATALOGUE_RADIUS_PC,

  showConstellations: true,
  showGrid: false,
  showFaintField: false,
  showLabels: true,
  showGalaxy: false,
  isolate: false,
  showZodiac: false,
  ayanamsa: 'lahiri',
  showTropical: false,
  showGrahas: false,
  skyTime: null,
  setSkyTime: (ms) =>
    set({
      skyTime: ms,
      years: ms === null ? 0 : decimalYear(new Date(ms)) - decimalYear(new Date()),
      momentNote: null,
    }),
  recordClock: 'zone',
  setRecordClock: (recordClock) => {
    const kept = keepClockReading(get(), { recordClock })
    set({ recordClock, ...kept })
  },
  momentNote: null,
  reorientRequest: 0,
  earthBound: false,
  grahaPanelOpen: true,
  grahaPositions: null,
  lagnaPosition: null,
  chartTitle: '',
  gridStepPc: 10,
  years: 0,
  hrBrush: null,
  showHrDiagram: false,
  openDrawer: null,
  labelCandidates: [],

  selection: null,
  hovered: null,
  activeConstellation: null,
  // Truth is the default; collapsing to the celestial sphere is the deliberate
  // act that shows what the constellations assume.
  dissolve: 1,
  sphereRadiusPc: DEFAULT_SPHERE_RADIUS_PC,

  focusRequest: null,
  tourStep: null,
  skyCulture: DEFAULT_CULTURE,
  cultureLoading: false,
  viewerNorth: (storedObserver?.latDeg ?? DEFAULT_OBSERVER_LAT_DEG) >= 0,
  observerLatDeg: storedObserver?.latDeg ?? DEFAULT_OBSERVER_LAT_DEG,
  observerLonDeg: storedObserver?.lonDeg ?? longitudeFromTimeZone(new Date()),
  observerSet: storedObserver !== null,
  observerName: storedObserver?.name ?? null,
  observerTimeZone: storedObserver?.timeZone ?? browserTimeZone(),
  showHorizon: true,
  setObserver: (latDeg, lonDeg, details) => {
    const observerLatDeg = Math.max(-90, Math.min(90, latDeg))
    const observerLonDeg = ((((lonDeg + 180) % 360) + 360) % 360) - 180
    const timeZone = details?.timeZone && isTimeZone(details.timeZone) ? details.timeZone : browserTimeZone()
    persistObserver({ latDeg: observerLatDeg, lonDeg: observerLonDeg, name: details?.name, timeZone })
    // A birth time typed before the place was chosen means that time at the
    // new place, not the same instant seen from somewhere else.
    const kept = keepClockReading(get(), { observerTimeZone: timeZone, observerLonDeg })
    set({
      ...kept,
      observerLatDeg,
      observerLonDeg,
      observerName: details?.name ?? null,
      observerTimeZone: timeZone,
      observerSet: true,
      // Visibility notes follow the hemisphere the viewer is standing in.
      viewerNorth: latDeg >= 0,
    })
  },
  flySpeed: 5,
  cameraDistancePc: 60,
  cameraPose: null,
  poseRequest: null,
  levelRequest: 0,
  fps: 0,

  init: async () => {
    set({ loading: true, error: null })
    try {
      // A page can choose its culture before init; the Jyotish page opens on
      // the nakshatras.
      const catalog = await loadCatalog(get().skyCulture)
      set({ catalog, loading: false })
    } catch (error) {
      set({
        loading: false,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  },

  enableFaintField: async () => {
    const { fieldTiers, fieldLoading } = get()
    if (fieldTiers.length || fieldLoading) {
      set({ showFaintField: true })
      return
    }

    set({ fieldLoading: true })
    try {
      // The AT-HYG faint field first, then each Gaia DR4 deep-field part as it
      // lands, so stars appear long before the last byte. Parts stay separate
      // draw calls: one 7M-star buffer crashed the GPU process in testing,
      // and merging would re-copy and re-upload everything per part.
      set({ fieldTiers: [await loadFieldTier('t2.bin')], showFaintField: true })
      for (const file of get().catalog?.manifest.deepField.files ?? []) {
        const part = await loadFieldTier(file)
        set((state) => ({ fieldTiers: [...state.fieldTiers, part] }))
      }
      set({ fieldLoading: false })
    } catch (error) {
      set({
        fieldLoading: false,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  },

  set: (key, value) => set({ [key]: value } as never),

  select: (index) => set({ selection: index === null ? null : { index } }),

  setActiveConstellation: (id) =>
    set((state) => ({
      activeConstellation: id,
      // Leaving a figure restores true distances. This said `0` until now,
      // which is the collapsed celestial sphere — the opposite of truth. It
      // dated from when dissolve defaulted to 0, and meant that clearing a
      // selection silently flattened the whole sky onto a shell.
      dissolve: id === null ? 1 : state.dissolve,
      sphereRadiusPc: id === null ? DEFAULT_SPHERE_RADIUS_PC : state.sphereRadiusPc,
    })),

  setSkyCulture: async (cultureId) => {
    const { catalog, skyCulture } = get()
    if (!catalog || cultureId === skyCulture) return

    set({ cultureLoading: true })
    try {
      const constellations = await loadConstellations(catalog.manifest, cultureId)
      set((state) => ({
        skyCulture: cultureId,
        cultureLoading: false,
        showConstellations: true,
        // Figure ids do not carry across cultures — Orion has no counterpart in
        // the nakshatras — so any active selection has to go.
        activeConstellation: null,
        dissolve: 1,
        sphereRadiusPc: DEFAULT_SPHERE_RADIUS_PC,
        catalog: state.catalog
          ? { ...state.catalog, constellations, cultureId }
          : state.catalog,
      }))
    } catch (error) {
      set({
        cultureLoading: false,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  },

  restorePose: (pose) =>
    set((state) => ({
      cameraMode: pose.mode,
      poseRequest: { ...pose, token: (state.poseRequest?.token ?? 0) + 1 },
    })),

  setHrBrush: (brush) => set({ hrBrush: brush }),

  startTour: () => set({ tourStep: 0 }),

  // The opening beat hides the figures to show bare sky. Stopping there would
  // otherwise strand the viewer with constellations off and no hint why, so the
  // tour always hands back the layer it borrowed.
  stopTour: () => set({ tourStep: null, showConstellations: true }),

  setTourStep: (step) => set({ tourStep: step }),

  viewGalaxy: () =>
    set((state) => ({
      showGalaxy: true,
      cameraMode: 'orbit',
      // Map mode sizes every star the same regardless of range, which at 30 kpc
      // turns the whole 1 kpc catalogue into one saturated blob. Apparent mode
      // lets distance do its work, so the real stars read as the small knot
      // around the Sun that they are.
      sizeMode: 'apparent',
      // Centring on the Centre rather than the Sun is the point: it puts us
      // 8.15 kpc out on a minor arm rather than at the middle of anything.
      focusRequest: {
        position: galacticCentre(),
        distance: 30000,
        // Straight down the north galactic pole, so the arms read face-on.
        lookFrom: galacticToEquatorial([0, 0, 1]),
        token: (state.focusRequest?.token ?? 0) + 1,
      },
    })),

  orientView: (preset) => {
    const { frame } = get()
    // "Top" means down the active frame's pole and "edge" means along its
    // plane, so the same button does the astronomically useful thing whether
    // you are thinking in equatorial or galactic terms.
    const axis: [number, number, number] = preset === 'top' ? [0, 0, 1] : [0, 1, 0]
    const lookFrom = frame === 'galactic' ? galacticToEquatorial(axis) : axis

    set((state) => ({
      focusRequest: { lookFrom, token: (state.focusRequest?.token ?? 0) + 1 },
    }))
  },

  resetView: () =>
    set((state) => ({
      cameraMode: 'earth',
      dissolve: 1,
      isolate: false,
      activeConstellation: null,
      selection: null,
      sphereRadiusPc: 120,
      focusRequest: {
        position: [0, 0, 0],
        distance: 0,
        token: (state.focusRequest?.token ?? 0) + 1,
      },
    })),

  lookToward: ([x, y, z]) =>
    set((state) => ({
      cameraMode: 'earth',
      focusRequest: { lookFrom: [-x, -y, -z], token: (state.focusRequest?.token ?? 0) + 1 },
    })),

  focusOn: (position, distance = 4, lookFrom) =>
    set((state) => ({
      focusRequest: {
        position,
        distance,
        lookFrom,
        token: (state.focusRequest?.token ?? 0) + 1,
      },
    })),

  viewConstellationFromEarth: (id) => {
    const { catalog } = get()
    const constellation = catalog?.constellations.find((c) => c.id === id)
    if (!catalog || !constellation) return

    const { direction, radiusDeg } = constellationSkyFrame(constellation, catalog.t0)
    set((state) => ({
      activeConstellation: id,
      showConstellations: true,
      cameraMode: 'earth',
      dissolve: 1,
      sphereRadiusPc: DEFAULT_SPHERE_RADIUS_PC,
      focusRequest: {
        lookFrom: [-direction[0], -direction[1], -direction[2]],
        // The whole figure with a margin; the vertical field is the tight one.
        fov: Math.min(85, Math.max(12, radiusDeg * 2.6)),
        token: (state.focusRequest?.token ?? 0) + 1,
      },
    }))
  },

  revealConstellation: (id) => {
    const { catalog } = get()
    if (!catalog) return

    const constellation = catalog.constellations.find((c) => c.id === id)
    if (!constellation) return

    const vantage = constellationVantage(constellation, catalog.t0)
    set((state) => ({
      activeConstellation: id,
      showConstellations: true,
      // Expanding to true distances is the reveal itself; the camera move only
      // provides an angle from which it is visible.
      dissolve: 1,
      // Match the shell to the figure so the collapse reads as stars sliding
      // along their sight lines, not as the sky shrinking away.
      sphereRadiusPc: vantage.spanPc * 0.5,
      focusRequest: {
        position: vantage.target,
        distance: vantage.distance,
        lookFrom: vantage.lookFrom,
        token: (state.focusRequest?.token ?? 0) + 1,
      },
    }))
  },
}))

// Lets the screenshot harness drive the scene into a given state.
if (import.meta.env.DEV && typeof window !== 'undefined') {
  ;(window as unknown as { __starmap: typeof useStarmap }).__starmap = useStarmap
}
