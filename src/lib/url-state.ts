import { MAX_YEARS } from './proper-motion.ts'
import { yawPitchToQuaternion } from './orientation.ts'
import type { AyanamsaSystem } from './jyotish.ts'
import type { RecordClock } from './zoned-time.ts'
import type { CameraPose } from '../state/store.ts'

/**
 * Shareable views, encoded in the URL hash.
 *
 * Without this the address bar never changes: you cannot send anyone a link to
 * "Orion, revealed, side-on" or "the Chinese sky", only instructions for
 * reproducing it. The hash is used rather than a path because GitHub Pages is a
 * static host with no routing — anything after `#` never reaches the server, so
 * a deep link survives a refresh with no server configuration at all.
 *
 * Only values that differ from the defaults are written, which keeps a bare URL
 * meaning "the default view" and keeps a shared link short enough to paste.
 */

export interface UrlState {
  culture?: string
  figure?: string
  star?: number
  pose?: CameraPose
  frame?: 'equatorial' | 'galactic'
  unit?: 'pc' | 'ly'
  dissolve?: number
  years?: number
  /** Earth view's observer, only when set by hand. */
  location?: { latDeg: number; lonDeg: number; name?: string; timeZone?: string }
  ayanamsa?: AyanamsaSystem
  /** The chart sheet is open, with this title. */
  chart?: { title?: string }
  /** A fixed moment for the sky, in ms; absent means "now". */
  skyTime?: number
  /** The clock a typed time was recorded in, when it is not the place's zone. */
  recordClock?: Exclude<RecordClock, 'zone'>
  brush?: { ciMin: number; ciMax: number; magMin: number; magMax: number }
  layers?: {
    constellations?: boolean
    labels?: boolean
    grid?: boolean
    galaxy?: boolean
    isolate?: boolean
    faint?: boolean
    zodiac?: boolean
    grahas?: boolean
    tropical?: boolean
  }
}

/** Layer keys, in the order they are written into the hash. */
const LAYER_KEYS = ['constellations', 'labels', 'grid', 'galaxy', 'isolate', 'faint', 'zodiac', 'grahas', 'tropical'] as const
type LayerKey = (typeof LAYER_KEYS)[number]

/** Short codes so the hash stays readable and paste-safe. */
const LAYER_CODES: Record<LayerKey, string> = {
  constellations: 'c',
  labels: 'l',
  grid: 'g',
  galaxy: 'w',
  isolate: 'i',
  faint: 'f',
  zodiac: 'z',
  grahas: 'p',
  tropical: 't',
}

/** Enough precision to restore a view; more just bloats the link. */
function round(value: number, places: number): number {
  const factor = 10 ** places
  return Math.round(value * factor) / factor
}

function encodePose(pose: CameraPose): string {
  // Angles to 4 places is finer than a pixel at any sane field of view;
  // positions to 2 places is a hundredth of a parsec.
  return [
    pose.mode,
    round(pose.target[0], 2),
    round(pose.target[1], 2),
    round(pose.target[2], 2),
    round(pose.distance, 3),
    ...pose.orientation.map((value) => round(value, 5)),
    round(pose.fov, 1),
  ].join(',')
}

function decodePose(raw: string): CameraPose | undefined {
  const parts = raw.split(',')
  // 10 parts carry an orientation quaternion; 8 are older links with yaw/pitch.
  if (parts.length !== 10 && parts.length !== 8) return undefined

  const mode = parts[0]
  if (mode !== 'orbit' && mode !== 'fly' && mode !== 'earth') return undefined

  const numbers = parts.slice(1).map(Number)
  if (numbers.some((value) => !Number.isFinite(value))) return undefined

  let orientation: [number, number, number, number]
  if (parts.length === 10) {
    const [x, y, z, w] = numbers.slice(4, 8)
    const length = Math.hypot(x, y, z, w)
    if (length < 1e-6) return undefined
    orientation = [x / length, y / length, z / length, w / length]
  } else {
    const q = yawPitchToQuaternion(numbers[4], numbers[5])
    orientation = [q.x, q.y, q.z, q.w]
  }

  return {
    mode,
    target: [numbers[0], numbers[1], numbers[2]],
    distance: numbers[3],
    orientation,
    fov: numbers[numbers.length - 1],
  }
}

export function encodeUrlState(state: UrlState): string {
  const params = new URLSearchParams()

  if (state.culture) params.set('cul', state.culture)
  if (state.figure) params.set('fig', state.figure)
  if (state.star !== undefined) params.set('star', String(state.star))
  if (state.pose) params.set('cam', encodePose(state.pose))
  if (state.frame) params.set('frm', state.frame === 'galactic' ? 'gal' : 'eq')
  if (state.unit) params.set('u', state.unit)
  if (state.dissolve !== undefined) params.set('dep', String(round(state.dissolve, 2)))
  if (state.years !== undefined && state.years !== 0) params.set('yr', String(Math.round(state.years)))
  if (state.location) {
    params.set('loc', `${round(state.location.latDeg, 2)},${round(state.location.lonDeg, 2)}`)
    if (state.location.name) params.set('place', state.location.name)
    if (state.location.timeZone) params.set('tz', state.location.timeZone)
  }
  if (state.ayanamsa) params.set('aya', state.ayanamsa)
  if (state.recordClock) {
    const clock = state.recordClock
    params.set('clk', typeof clock === 'object' ? `${clock.minutes >= 0 ? '+' : '-'}${Math.abs(clock.minutes)}` : clock)
  }
  if (state.chart) {
    params.set('chart', '1')
    if (state.chart.title) params.set('title', state.chart.title)
  }
  // UTC to the minute: the Moon moves about half an arcminute in that time.
  if (state.skyTime !== undefined) params.set('at', new Date(state.skyTime).toISOString().slice(0, 16) + 'Z')
  if (state.brush) {
    params.set(
      'hr',
      [state.brush.ciMin, state.brush.ciMax, state.brush.magMin, state.brush.magMax]
        .map((v) => round(v, 2))
        .join(','),
    )
  }

  if (state.layers) {
    // Written as two lists so an absent key means "leave at the default",
    // rather than silently switching a layer off.
    const on: string[] = []
    const off: string[] = []
    for (const key of LAYER_KEYS) {
      const value = state.layers[key]
      if (value === true) on.push(LAYER_CODES[key])
      else if (value === false) off.push(LAYER_CODES[key])
    }
    if (on.length) params.set('on', on.join(''))
    if (off.length) params.set('off', off.join(''))
  }

  // URLSearchParams percent-encodes commas, which makes the hash needlessly
  // ugly for something that never reaches a server.
  return params.toString().replace(/%2C/g, ',')
}

export function decodeUrlState(hash: string): UrlState {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const state: UrlState = {}

  const culture = params.get('cul')
  if (culture) state.culture = culture

  const figure = params.get('fig')
  if (figure) state.figure = figure

  const star = params.get('star')
  if (star !== null && Number.isInteger(Number(star))) state.star = Number(star)

  const cam = params.get('cam')
  if (cam) {
    const pose = decodePose(cam)
    if (pose) state.pose = pose
  }

  const frame = params.get('frm')
  if (frame === 'gal') state.frame = 'galactic'
  else if (frame === 'eq') state.frame = 'equatorial'

  const unit = params.get('u')
  if (unit === 'pc' || unit === 'ly') state.unit = unit

  const dissolve = params.get('dep')
  if (dissolve !== null) {
    const value = Number(dissolve)
    if (Number.isFinite(value)) state.dissolve = Math.min(Math.max(value, 0), 1)
  }

  const years = params.get('yr')
  if (years !== null) {
    const value = Number(years)
    if (Number.isFinite(value)) state.years = Math.min(Math.max(value, -MAX_YEARS), MAX_YEARS)
  }

  const loc = params.get('loc')?.split(',').map(Number)
  if (loc?.length === 2 && loc.every(Number.isFinite) && Math.abs(loc[0]) <= 90 && Math.abs(loc[1]) <= 180) {
    const name = params.get('place')
    const timeZone = params.get('tz')
    state.location = {
      latDeg: loc[0],
      lonDeg: loc[1],
      ...(name ? { name: name.slice(0, 80) } : {}),
      // Only a zone shaped like an IANA name; the store checks the browser knows it.
      ...(timeZone && /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)*$/.test(timeZone) ? { timeZone } : {}),
    }
  }

  const ayanamsa = params.get('aya')
  if (ayanamsa === 'lahiri' || ayanamsa === 'chitra') state.ayanamsa = ayanamsa

  const clk = params.get('clk')
  if (clk === 'bombay' || clk === 'lmt') state.recordClock = clk
  else if (clk && /^[+-]\d{1,3}$/.test(clk) && Math.abs(Number(clk)) <= 14 * 60) state.recordClock = { minutes: Number(clk) }

  if (params.get('chart') === '1') {
    const title = params.get('title')?.slice(0, 80)
    state.chart = title ? { title } : {}
  }

  const skyTime = Date.parse(params.get('at') ?? '')
  if (Number.isFinite(skyTime)) state.skyTime = skyTime

  const hr = params.get('hr')
  if (hr) {
    const parts = hr.split(',').map(Number)
    if (parts.length === 4 && parts.every(Number.isFinite)) {
      state.brush = { ciMin: parts[0], ciMax: parts[1], magMin: parts[2], magMax: parts[3] }
    }
  }

  const on = params.get('on') ?? ''
  const off = params.get('off') ?? ''
  if (on || off) {
    const layers: NonNullable<UrlState['layers']> = {}
    for (const key of LAYER_KEYS) {
      const code = LAYER_CODES[key]
      if (on.includes(code)) layers[key] = true
      else if (off.includes(code)) layers[key] = false
    }
    if (Object.keys(layers).length > 0) state.layers = layers
  }

  return state
}
