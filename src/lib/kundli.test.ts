import { describe, expect, it } from 'vitest'
import { NORTH_HOUSES, SOUTH_CELLS, bodyLabel, chartBodies, houseOf, wrapTitle } from './kundli.ts'

const area = (polygon: [number, number][]) =>
  Math.abs(polygon.reduce((s, [x, y], i) => {
    const [nx, ny] = polygon[(i + 1) % polygon.length]
    return s + x * ny - nx * y
  }, 0)) / 2

describe('kundli', () => {
  it('counts whole-sign houses from the Lagna', () => {
    expect(houseOf(4, 4)).toBe(1)
    expect(houseOf(5, 4)).toBe(2)
    expect(houseOf(3, 4)).toBe(12)
  })

  it('tiles the North Indian square with twelve houses, four big and eight small', () => {
    expect(NORTH_HOUSES).toHaveLength(12)
    expect(NORTH_HOUSES.reduce((s, h) => s + area(h.polygon), 0)).toBeCloseTo(1, 9)
    const big = NORTH_HOUSES.filter((h) => area(h.polygon) > 0.1).map((h) => h.house)
    expect(big).toEqual([1, 4, 7, 10])
  })

  it('writes every rashi number and body list inside its own house', () => {
    const inside = ([x, y]: [number, number], polygon: [number, number][]) => {
      let hit = false
      for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const [xi, yi] = polygon[i]
        const [xj, yj] = polygon[j]
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
      }
      return hit
    }
    for (const house of NORTH_HOUSES) {
      expect(inside(house.rashiAt, house.polygon)).toBe(true)
      expect(inside(house.centre, house.polygon)).toBe(true)
    }
  })

  it('puts the first house at the top centre and runs counter-clockwise', () => {
    const [first, second, , fourth] = NORTH_HOUSES
    expect(first.centre[0]).toBeCloseTo(0.5, 9)
    expect(first.centre[1]).toBeLessThan(0.5)
    expect(second.centre[0]).toBeLessThan(0.5)
    expect(fourth.centre[0]).toBeLessThan(0.5)
    expect(fourth.centre[1]).toBeCloseTo(0.5, 9)
  })

  it('places the twelve South Indian rashis round the edge of the grid', () => {
    const keys = SOUTH_CELLS.map(([c, r]) => `${c},${r}`)
    expect(new Set(keys).size).toBe(12)
    expect(SOUTH_CELLS.every(([c, r]) => c === 0 || c === 3 || r === 0 || r === 3)).toBe(true)
    expect(SOUTH_CELLS[11]).toEqual([0, 0])
  })

  it('wraps a long title into two lines with an ellipsis', () => {
    expect(wrapTitle('Birth chart', 22, 2)).toEqual(['Birth chart'])
    const lines = wrapTitle('Shri Ramchandra Dattatreya Kulkarni, birth chart as recorded by the family priest', 22, 2)
    expect(lines).toHaveLength(2)
    expect(lines.every((line) => line.length <= 22)).toBe(true)
    expect(lines[1].endsWith('…')).toBe(true)
  })

  it('labels bodies the way charts do', () => {
    const bodies = chartBodies(
      { lonDeg: 135.5, latDeg: 0, rashi: 4, degInRashi: 15.5, nakshatra: 10, pada: 1 },
      [
        { id: 'shani', lonDeg: 333, latDeg: 0, rashi: 11, degInRashi: 3.9, nakshatra: 24, pada: 4, retrograde: true },
        { id: 'rahu', lonDeg: 298, latDeg: 0, rashi: 9, degInRashi: 28.5, nakshatra: 22, pada: 2, retrograde: true },
      ],
    )
    expect(bodies.map(bodyLabel)).toEqual(['La 15°', 'Sa 3° R', 'Ra 28°'])
  })
})
