import { forwardRef, useMemo } from 'react'
import { apparentMagnitude } from '../lib/astro.ts'
import { FIELDS_PER_STAR } from '../lib/catalog-format.ts'
import type { LoadedCatalog } from '../lib/catalog-loader.ts'
import type { GrahaPosition, LagnaPosition } from '../lib/grahas.ts'
import { AYANAMSA_SYSTEMS, type AyanamsaSystem, RASHIS, RASHI_DEG, equatorialFromEcliptic } from '../lib/jyotish.ts'
import { type ChartBody, CHART_LABELS, NORTH_HOUSES, SOUTH_CELLS, bodyLabel, houseOf, wrapTitle } from '../lib/kundli.ts'
import { projectToDisc, rimPoint, skyBasis } from '../lib/sky-picture.ts'

/*
 * Charts are drawn as standalone SVG with every colour and size inline, so
 * the same drawing is what shows on screen, what downloads as SVG or PNG,
 * and what prints. Paper and ink, like a chart written by hand.
 */
export const PAPER = '#fbf6ea'
export const INK = '#2a2119'
const RULE = '#8a6a3c'
/** Rashi numbers and names: dark enough to read at 4.5:1 or better on the paper. */
const FAINT = '#6b4f2a'
const ACCENT = '#b8651b'
const FONT = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', 'Noto Sans Devanagari', sans-serif"

const CHART_SIZE = 360
const MARGIN = 10

function Lines({ x, y, lines, size }: { x: number; y: number; lines: string[]; size: number }) {
  const lineHeight = size * 1.25
  const top = y - ((lines.length - 1) * lineHeight) / 2
  return (
    <>
      {lines.map((line, i) => (
        <text key={i} x={x} y={top + i * lineHeight} fontSize={size} fill={INK} textAnchor="middle" dominantBaseline="middle" fontFamily={FONT}>
          {line}
        </text>
      ))}
    </>
  )
}

/**
 * A house's grahas. Up to `rows` stack in one column; more flow into two
 * narrower columns at a smaller size, so even a stellium of eight stays
 * inside its house rather than spilling off the chart.
 */
function BodyStack({ x, y, labels, rows }: { x: number; y: number; labels: string[]; rows: number }) {
  if (labels.length <= rows) return <Lines x={x} y={y} lines={labels} size={13} />
  // Once both columns are full, drop the spaces ("Me23°R") so they fit side by side.
  const crowded = labels.length >= rows * 2
  const lines = crowded ? labels.map((label) => label.replace(/ /g, '')) : labels
  const half = Math.ceil(lines.length / 2)
  const size = crowded ? 9.5 : 10.5
  const gap = size * 2.4
  return (
    <>
      <Lines x={x - gap} y={y} lines={lines.slice(0, half)} size={size} />
      <Lines x={x + gap} y={y} lines={lines.slice(half)} size={size} />
    </>
  )
}


interface ChartProps {
  bodies: ChartBody[]
  lagnaRashi: number
  /** Lines for the chart's centre (South) or caption (North). */
  caption: string[]
}

/** North Indian chart: fixed houses, first at the top, rashi numbers following the Lagna. */
export const NorthChart = forwardRef<SVGSVGElement, ChartProps>(function NorthChart({ bodies, lagnaRashi, caption }, ref) {
  const span = CHART_SIZE - MARGIN * 2
  const at = ([x, y]: [number, number]): [number, number] => [MARGIN + x * span, MARGIN + y * span]
  const [title, ...rest] = caption
  const captionLines = [...wrapTitle(title, 46, 2), ...rest]
  const height = CHART_SIZE + 18 * captionLines.length + 6

  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${CHART_SIZE} ${height}`} width={CHART_SIZE} height={height} role="img" aria-label="North Indian chart">
      <rect className="chart-bg" width={CHART_SIZE} height={height} fill={PAPER} />
      <g stroke={RULE} strokeWidth={1.4} fill="none">
        <rect x={MARGIN} y={MARGIN} width={span} height={span} />
        <path d={`M${at([0, 0])}L${at([1, 1])}M${at([1, 0])}L${at([0, 1])}`} />
        <path d={`M${at([0.5, 0])}L${at([1, 0.5])}L${at([0.5, 1])}L${at([0, 0.5])}Z`} />
      </g>
      {NORTH_HOUSES.map((house) => {
        const rashi = (lagnaRashi + house.house - 1) % 12
        const here = bodies.filter((b) => houseOf(b.rashi, lagnaRashi) === house.house)
        const [cx, cy] = at(house.centre)
        const [rx, ry] = at(house.rashiAt)
        return (
          <g key={house.house}>
            <text x={rx} y={ry} fontSize={12} fill={FAINT} textAnchor="middle" dominantBaseline="middle" fontFamily={FONT}>
              {rashi + 1}
            </text>
            <BodyStack x={cx} y={cy} labels={here.map(bodyLabel)} rows={house.house % 3 === 1 ? 5 : 3} />
          </g>
        )
      })}
      {captionLines.map((line, i) => (
        <text key={i} x={CHART_SIZE / 2} y={CHART_SIZE + 12 + i * 18} fontSize={12} fill={INK} textAnchor="middle" fontFamily={FONT}>
          {line}
        </text>
      ))}
    </svg>
  )
})

/** South Indian chart: fixed rashis round the edge, the Lagna marked where it falls. */
export const SouthChart = forwardRef<SVGSVGElement, ChartProps>(function SouthChart({ bodies, lagnaRashi, caption }, ref) {
  const cell = (CHART_SIZE - MARGIN * 2) / 4
  const origin = (col: number, row: number): [number, number] => [MARGIN + col * cell, MARGIN + row * cell]

  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${CHART_SIZE} ${CHART_SIZE}`} width={CHART_SIZE} height={CHART_SIZE} role="img" aria-label="South Indian chart">
      <rect className="chart-bg" width={CHART_SIZE} height={CHART_SIZE} fill={PAPER} />
      {SOUTH_CELLS.map(([col, row], rashi) => {
        const [x, y] = origin(col, row)
        const here = bodies.filter((b) => b.rashi === rashi)
        return (
          <g key={rashi}>
            <rect x={x} y={y} width={cell} height={cell} fill="none" stroke={RULE} strokeWidth={1.4} />
            {rashi === lagnaRashi && <path d={`M${x} ${y + 18}L${x + 18} ${y}`} stroke={ACCENT} strokeWidth={1.6} />}
            <text x={x + cell - 5} y={y + 14} fontSize={11.5} fill={FAINT} textAnchor="end" fontFamily={FONT}>
              {RASHIS[rashi].name}
            </text>
            <BodyStack x={x + cell / 2} y={y + cell / 2 + 8} labels={here.map(bodyLabel)} rows={4} />
          </g>
        )
      })}
      <rect x={MARGIN + cell} y={MARGIN + cell} width={cell * 2} height={cell * 2} fill="none" stroke={RULE} strokeWidth={1.4} />
      <Lines
        x={CHART_SIZE / 2}
        y={CHART_SIZE / 2}
        lines={[...wrapTitle(caption[0], 22, 2), ...caption.slice(1)]}
        size={11.5}
      />
    </svg>
  )
})

const SKY_SIZE = 480
const SKY_R = 196
const SKY_CX = SKY_SIZE / 2
const SKY_CY = 262

interface SkyPictureProps {
  catalog: LoadedCatalog
  grahas: GrahaPosition[]
  lagna: LagnaPosition
  latDeg: number
  lonDeg: number
  time: number
  ayanamsa: AyanamsaSystem
  heading: string
  caption: string
}

/**
 * The visible sky above the place at the moment: stars to magnitude 5, the
 * culture's figures, the ecliptic with its rashis, the grahas, and the Lagna
 * on the eastern rim.
 */
export const SkyPicture = forwardRef<SVGSVGElement, SkyPictureProps>(function SkyPicture(
  { catalog, grahas, lagna, latDeg, lonDeg, time, ayanamsa, heading, caption },
  ref,
) {
  const drawing = useMemo(() => {
    const basis = skyBasis(latDeg, lonDeg, new Date(time))
    const place = (v: [number, number, number]) => {
      const p = projectToDisc(v, basis)
      return p ? ([SKY_CX + p.x * SKY_R, SKY_CY + p.y * SKY_R] as [number, number]) : null
    }
    const { attributes, count } = catalog.t0
    const starAt = (i: number): [number, number, number] => {
      const b = i * FIELDS_PER_STAR
      return [attributes[b], attributes[b + 1], attributes[b + 2]]
    }

    const stars: { x: number; y: number; r: number }[] = []
    for (let i = 0; i < count; i++) {
      const v = starAt(i)
      const distance = Math.hypot(...v)
      // The Sun is in the catalogue at distance zero; we are standing on it.
      if (distance < 0.001) continue
      const mag = apparentMagnitude(attributes[i * FIELDS_PER_STAR + 3], distance)
      if (mag > 5) continue
      const p = place(v)
      if (p) stars.push({ x: p[0], y: p[1], r: Math.max(0.55, 2.7 - 0.42 * mag) })
    }

    const figures: string[] = []
    for (const figure of catalog.constellations) {
      for (const line of figure.lines) {
        for (let i = 0; i + 1 < line.path.length; i++) {
          const a = place(starAt(line.path[i]))
          const b = place(starAt(line.path[i + 1]))
          if (a && b) figures.push(`M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`)
        }
      }
    }

    // The ecliptic, broken wherever it dips below the horizon, with rashi ticks and names.
    const start = AYANAMSA_SYSTEMS[ayanamsa].j2000Deg
    let ecliptic = ''
    let pen = false
    for (let s = 0; s <= 360; s += 1) {
      const p = place(equatorialFromEcliptic(start + s, 0))
      if (p) ecliptic += `${pen ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`
      pen = p !== null
    }
    const ticks: string[] = []
    const rashiLabels: { x: number; y: number; name: string }[] = []
    RASHIS.forEach((rashi, i) => {
      const a = place(equatorialFromEcliptic(start + i * RASHI_DEG, -3))
      const b = place(equatorialFromEcliptic(start + i * RASHI_DEG, 3))
      if (a && b) ticks.push(`M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`)
      const label = place(equatorialFromEcliptic(start + (i + 0.5) * RASHI_DEG, 6))
      if (label) rashiLabels.push({ x: label[0], y: label[1], name: rashi.name })
    })

    const visible = grahas
      .map((g) => ({ id: g.id, colour: g.colour, at: place(g.direction) }))
      .filter((g): g is { id: GrahaPosition['id']; colour: string; at: [number, number] } => g.at !== null)
    // Labels sit to the right of their dot; any that would overlap one already
    // placed step down (or up) a line, so close grahas stay readable.
    const placed: [number, number][] = []
    const bodies = visible.map((g) => {
      const offsets = [0, 13, -13, 26, -26, 39]
      const dy = offsets.find((o) => placed.every(([px, py]) => Math.abs(px - g.at[0]) > 24 || Math.abs(py - (g.at[1] + o)) > 11)) ?? 0
      placed.push([g.at[0], g.at[1] + dy])
      return { ...g, labelDy: dy }
    })
    const daytime = visible.some((g) => g.id === 'surya')

    // The Lagna sits on the horizon by definition: mark it on the rim by its bearing.
    const rim = rimPoint(lagna.direction, basis)
    const lagnaAt: [number, number] = [SKY_CX + rim.x * SKY_R, SKY_CY + rim.y * SKY_R]
    // Its label goes outside the disc, clear of whatever is rising with it.
    const lagnaLabelAt: [number, number] = [SKY_CX + rim.x * (SKY_R + 24), SKY_CY + rim.y * (SKY_R + 24) + 4]

    return { stars, figures: figures.join(''), ecliptic, ticks: ticks.join(''), rashiLabels, bodies, lagnaAt, lagnaLabelAt, daytime }
  }, [catalog, grahas, lagna, latDeg, lonDeg, time, ayanamsa])

  const cardinals: [string, number, number][] = [
    ['N', SKY_CX, SKY_CY - SKY_R - 10],
    ['S', SKY_CX, SKY_CY + SKY_R + 18],
    ['E', SKY_CX - SKY_R - 14, SKY_CY + 4],
    ['W', SKY_CX + SKY_R + 14, SKY_CY + 4],
  ]

  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${SKY_SIZE} ${SKY_SIZE + 40}`} width={SKY_SIZE} height={SKY_SIZE + 40} role="img" aria-label="The sky above the place at that moment">
      <rect className="chart-bg" width={SKY_SIZE} height={SKY_SIZE + 40} fill={PAPER} />
      <text x={SKY_CX} y={26} fontSize={15} fontWeight={600} fill={INK} textAnchor="middle" fontFamily={FONT}>
        {heading}
      </text>
      <circle cx={SKY_CX} cy={SKY_CY} r={SKY_R} fill="#0b1224" stroke={RULE} strokeWidth={1.4} />
      <path d={drawing.figures} stroke="#5d7ea8" strokeWidth={0.8} strokeOpacity={0.75} fill="none" />
      <path d={drawing.ecliptic} stroke="#e0a048" strokeWidth={1.2} fill="none" />
      <path d={drawing.ticks} stroke="#e0a048" strokeWidth={1} fill="none" />
      {drawing.stars.map((s, i) => (
        <circle key={i} cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={s.r.toFixed(2)} fill="#f4f1e8" />
      ))}
      {drawing.rashiLabels.map((l) => (
        <text key={l.name} x={l.x} y={l.y} fontSize={10} fill="#e8b46a" textAnchor="middle" fontFamily={FONT} letterSpacing="0.04em">
          {l.name.toUpperCase()}
        </text>
      ))}
      {drawing.bodies.map((g) => (
        <g key={g.id}>
          <circle cx={g.at[0]} cy={g.at[1]} r={4.2} fill={g.colour} stroke="#0b1224" strokeWidth={1} />
          <text x={g.at[0] + 7} y={g.at[1] + 4 + g.labelDy} fontSize={11} fontWeight={600} fill="#fbf0d8" fontFamily={FONT}>
            {CHART_LABELS[g.id]}
          </text>
        </g>
      ))}
      <circle cx={drawing.lagnaAt[0]} cy={drawing.lagnaAt[1]} r={5} fill="none" stroke={ACCENT} strokeWidth={2} />
      <text x={drawing.lagnaLabelAt[0]} y={drawing.lagnaLabelAt[1]} fontSize={10.5} fontWeight={600} fill={ACCENT} textAnchor="middle" fontFamily={FONT}>
        Lagna
      </text>
      {cardinals.map(([label, x, y]) => (
        <text key={label} x={x} y={y} fontSize={12} fontWeight={600} fill={RULE} textAnchor="middle" fontFamily={FONT}>
          {label}
        </text>
      ))}
      <text x={SKY_CX} y={SKY_SIZE + 26} fontSize={12} fill={INK} textAnchor="middle" fontFamily={FONT}>
        {caption}
        {drawing.daytime ? ' · Sun up: daytime sky' : ''}
      </text>
    </svg>
  )
})
