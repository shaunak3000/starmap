/**
 * What a Jyotish chart needs beyond the positions: whole-sign houses counted
 * from the Lagna's rashi, the short labels charts use, and the layouts of the
 * North Indian (diamond) and South Indian (square) styles, in unit squares.
 */

import type { SiderealPosition } from './jyotish.ts'

export type ChartBodyId =
  | 'lagna' | 'surya' | 'chandra' | 'mangala' | 'budha' | 'guru' | 'shukra' | 'shani' | 'rahu' | 'ketu'

export const CHART_LABELS: Record<ChartBodyId, string> = {
  lagna: 'La',
  surya: 'Su',
  chandra: 'Mo',
  mangala: 'Ma',
  budha: 'Me',
  guru: 'Ju',
  shukra: 'Ve',
  shani: 'Sa',
  rahu: 'Ra',
  ketu: 'Ke',
}

export interface ChartBody {
  id: ChartBodyId
  rashi: number
  degInRashi: number
  retrograde: boolean
}

/** "Su 17°", "Sa 3° R". Rahu and Ketu are always retrograde, so it goes unsaid. */
export function bodyLabel(body: ChartBody): string {
  const retro = body.retrograde && body.id !== 'rahu' && body.id !== 'ketu' && body.id !== 'lagna'
  return `${CHART_LABELS[body.id]} ${Math.floor(body.degInRashi)}°${retro ? ' R' : ''}`
}

/** Whole-sign house, 1-12: the Lagna's rashi is the first house. */
export function houseOf(rashi: number, lagnaRashi: number): number {
  return ((rashi - lagnaRashi + 12) % 12) + 1
}

/** The Lagna first, then the grahas in their usual order. */
export function chartBodies(
  lagna: SiderealPosition,
  grahas: (SiderealPosition & { id: string; retrograde: boolean })[],
): ChartBody[] {
  return [
    { id: 'lagna', rashi: lagna.rashi, degInRashi: lagna.degInRashi, retrograde: false },
    ...grahas.map((g) => ({
      id: g.id as ChartBodyId,
      rashi: g.rashi,
      degInRashi: g.degInRashi,
      retrograde: g.retrograde,
    })),
  ]
}

type Point = [number, number]

export interface NorthHouse {
  house: number
  polygon: Point[]
  /** Where the house's bodies are written. */
  centre: Point
  /** Where its rashi number goes: toward the house's innermost corner, as charts write it. */
  rashiAt: Point
}

// Corners, edge midpoints, the centre, and where the inner diamond crosses the diagonals.
const TL: Point = [0, 0]
const TR: Point = [1, 0]
const BR: Point = [1, 1]
const BL: Point = [0, 1]
const T: Point = [0.5, 0]
const R: Point = [1, 0.5]
const B: Point = [0.5, 1]
const L: Point = [0, 0.5]
const C: Point = [0.5, 0.5]
const Q1: Point = [0.25, 0.25]
const Q2: Point = [0.75, 0.25]
const Q3: Point = [0.75, 0.75]
const Q4: Point = [0.25, 0.75]

const centroid = (points: Point[]): Point => [
  points.reduce((s, p) => s + p[0], 0) / points.length,
  points.reduce((s, p) => s + p[1], 0) / points.length,
]
const toward = (from: Point, to: Point, t: number): Point => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]

/**
 * North Indian chart: houses are fixed, the first at the top centre, running
 * counter-clockwise; the rashi numbers move with the Lagna.
 */
export const NORTH_HOUSES: NorthHouse[] = (
  [
    [1, [T, Q2, C, Q1]],
    [2, [TL, T, Q1]],
    [3, [TL, Q1, L]],
    [4, [L, Q1, C, Q4]],
    [5, [L, Q4, BL]],
    [6, [BL, Q4, B]],
    [7, [B, Q4, C, Q3]],
    [8, [B, Q3, BR]],
    [9, [BR, Q3, R]],
    [10, [R, Q3, C, Q2]],
    [11, [R, Q2, TR]],
    [12, [TR, Q2, T]],
  ] as [number, Point[]][]
).map(([house, polygon]) => {
  const middle = centroid(polygon)
  // The big houses meet at the centre; each small triangle's inner corner is
  // where the diamond crosses a diagonal. Heading for the centre from a
  // triangle would cross into its neighbour.
  const inner = polygon.reduce((best, p) => (Math.hypot(p[0] - 0.5, p[1] - 0.5) < Math.hypot(best[0] - 0.5, best[1] - 0.5) ? p : best))
  // A triangle's centroid sits close to the chart's outer edge; write its
  // grahas a little deeper in, and its number deeper still, in the corner.
  const big = polygon.length === 4
  const centre = big ? middle : toward(middle, inner, 0.15)
  return { house, polygon, centre, rashiAt: toward(middle, inner, big ? 0.6 : 0.68) }
})

/** South Indian chart: rashis are fixed round a 4×4 grid, Meena top-left, Mesha next, clockwise. */
export const SOUTH_CELLS: Point[] = [
  [1, 0], // Mesha
  [2, 0], // Vrishabha
  [3, 0], // Mithuna
  [3, 1], // Karka
  [3, 2], // Simha
  [3, 3], // Kanya
  [2, 3], // Tula
  [1, 3], // Vrishchika
  [0, 3], // Dhanu
  [0, 2], // Makara
  [0, 1], // Kumbha
  [0, 0], // Meena
]

/** Wraps a title into at most `lines` lines of `width` characters, with an ellipsis past that. */
export function wrapTitle(text: string, width: number, lines: number): string[] {
  const out: string[] = []
  let current = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = current ? `${current} ${word}` : word
    if (next.length <= width) {
      current = next
      continue
    }
    if (current) out.push(current)
    current = word.length > width ? `${word.slice(0, width - 1)}…` : word
  }
  if (current) out.push(current)
  if (out.length > lines) {
    const kept = out.slice(0, lines)
    kept[lines - 1] = `${kept[lines - 1].slice(0, width - 1).replace(/\s+\S*$/, '')}…`
    return kept
  }
  return out
}
