import { describe, expect, it } from 'vitest'
import { evalCubic, findSource, fitCubic, SkyIndex, type GaiaDr4 } from './gaia-dr4.ts'

describe('findSource', () => {
  const ids = [3n, 17n, 2n ** 60n, 2n ** 62n + 5n]
  const dr4 = { count: ids.length, ids: BigInt64Array.from(ids) } as GaiaDr4

  it('finds ids beyond 2^53, where Number would lose them', () => {
    expect(findSource(dr4, 2n ** 62n + 5n)).toBe(3)
    expect(findSource(dr4, 2n ** 62n + 4n)).toBe(-1)
  })

  it('finds the first and misses what is absent', () => {
    expect(findSource(dr4, 3n)).toBe(0)
    expect(findSource(dr4, 4n)).toBe(-1)
  })
})

describe('fitCubic', () => {
  const truth = [0.1, -0.02, 0.2, -0.01]
  const xs = Array.from({ length: 200 }, (_, i) => -0.4 + (i / 199) * 3.5)
  const ys = xs.map((x) => evalCubic(truth, x))

  it('recovers an exact cubic', () => {
    const fit = fitCubic(xs, ys, 0.5)
    fit.coefficients.forEach((c, i) => expect(c).toBeCloseTo(truth[i], 6))
    expect(fit.rms).toBeLessThan(1e-6)
  })

  it('clips a mismatched pair instead of bending around it', () => {
    const polluted = [...ys]
    polluted[100] += 5
    const fit = fitCubic(xs, polluted, 0.5)
    expect(fit.used).toBe(199)
    expect(evalCubic(fit.coefficients, xs[100])).toBeCloseTo(ys[100], 2)
  })
})

describe('SkyIndex', () => {
  const index = new SkyIndex()
  index.add(83.8221, -5.3911, 6.7)
  // Across RA 0h, where a naive RA grid would split neighbours.
  index.add(359.9995, 10, 11.2)

  it('matches a star a second away at similar brightness', () => {
    expect(index.hasMatch(83.8221 + 1 / 3600, -5.3911, 6.9, 3, 1)).toBe(true)
  })

  it('rejects a near neighbour of very different brightness', () => {
    expect(index.hasMatch(83.8221, -5.3911, 9.5, 3, 1)).toBe(false)
  })

  it('rejects a star outside the radius', () => {
    expect(index.hasMatch(83.8221 + 10 / 3600, -5.3911, 6.7, 3, 1)).toBe(false)
  })

  it('matches across the RA wrap', () => {
    expect(index.hasMatch(0.0001, 10, 11.2, 3, 1)).toBe(true)
  })
})
