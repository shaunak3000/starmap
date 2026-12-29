/**
 * Turns the raw files fetch-star-extras.ts writes into the plain-language
 * notes the star card shows. Each note keeps its source, so the card can say
 * who claims it — Hipparcos and Gaia disagree, and both can be right.
 */

import fs from 'node:fs'
import path from 'node:path'
import type { Planet, StarMeta, StarNote } from '../src/lib/catalog-format.ts'
import { EXTRAS_DIR } from './sources.ts'

/** Minimal CSV reader for archive output: quoted fields, no embedded newlines. */
function readCsv(file: string): Record<string, string>[] {
  const full = path.join(EXTRAS_DIR, file)
  if (!fs.existsSync(full)) throw new Error(`missing ${full}. Run: npm run data:fetch`)
  const lines = fs.readFileSync(full, 'utf8').trim().split('\n')
  const split = (line: string) =>
    (line.match(/("([^"]|"")*"|[^,]*)(,|$)/g) ?? [])
      .slice(0, -1)
      .map((field) => field.replace(/,$/, '').replace(/^"(.*)"$/, '$1').replace(/""/g, '"'))
  const header = split(lines[0])
  return lines.slice(1).map((line) => {
    const fields = split(line)
    return Object.fromEntries(header.map((name, i) => [name, fields[i] ?? '']))
  })
}

const num = (value: string | undefined) => {
  if (value === undefined || value === '') return undefined
  const n = Number(value)
  return Number.isFinite(n) ? n : undefined
}

/** Hipparcos field H59 (MultFlag), ESA SP-1200 vol. 1 §2.1. */
const HIPPARCOS_MULTIPLICITY: Record<string, string> = {
  C: 'resolved double or multiple',
  O: 'binary with a measured orbit',
  G: 'unseen companion tugging its motion',
  V: 'possible binary (variability-induced motion)',
  X: 'possible binary (unmodelled motion)',
}

/** Hipparcos field H52 (VarType). C (constant) and R (colour revised) are not variability. */
const HIPPARCOS_VARIABILITY: Record<string, string> = {
  P: 'periodic variable',
  U: 'variable, no clear period',
  D: 'brightness changes caused by a companion',
  M: 'possibly micro-variable',
}

const GAIA_ORBIT: Record<string, string> = {
  SB1: 'spectroscopic binary',
  SB2: 'double-lined spectroscopic binary',
  SB1ScanAngleK1: 'spectroscopic binary',
  AstroSpectroSB1: 'binary seen in position and spectrum',
  Orbital: 'astrometric binary',
  OrbitalAlternative: 'astrometric binary',
  OrbitalPoorlyConstrained: 'probable astrometric binary',
  OrbitalTargetedSearch: 'astrometric binary',
  EclipsingBinary: 'eclipsing binary',
  EclipsingSpectro: 'eclipsing spectroscopic binary',
}

const GAIA_VARIABILITY: Record<string, string> = {
  in_vari_cepheid: 'Cepheid pulsator',
  in_vari_rrlyrae: 'RR Lyrae pulsator',
  in_vari_long_period_variable: 'long-period variable',
  in_vari_eclipsing_binary: 'eclipsing binary',
  in_vari_rotation_modulation: 'spotted star, brightness changes as it rotates',
  in_vari_short_timescale: 'short-timescale variable',
  in_vari_planetary_transit: 'planetary transit candidate',
  in_vari_flaring_star: 'flare star',
  in_vari_yso: 'young stellar object',
  in_vari_pms_oscillator: 'pre-main-sequence pulsator',
  in_vari_compact_companion: 'compact companion candidate',
}

type Extras = Pick<StarMeta, 'companions' | 'variability' | 'planets' | 'planetCandidates'>

export interface StarExtras {
  /** Everything known about a star, by any of its identifiers. */
  lookup(hip: number | undefined, gaia: string | undefined, hd: number | undefined): Extras
  counts: Record<string, number>
}

export function loadStarExtras(): StarExtras {
  const byHip = new Map<number, { companions: StarNote[]; variability: StarNote[] }>()
  for (const row of readCsv('hipparcos.csv')) {
    const hip = num(row.hip)
    if (hip === undefined) continue
    const companions: StarNote[] = []
    const variability: StarNote[] = []

    const multiplicity = HIPPARCOS_MULTIPLICITY[row.multflag]
    if (multiplicity) companions.push({ text: multiplicity, source: 'Hipparcos' })
    else if (row.ccdm) companions.push({ text: 'catalogued double or multiple', source: 'CCDM via Hipparcos' })

    const variable = HIPPARCOS_VARIABILITY[row.hvartype]
    if (variable) {
      const periodDays = row.hvartype === 'P' ? num(row.period) : undefined
      variability.push({ text: variable, ...(periodDays ? { periodDays } : {}), source: 'Hipparcos' })
    }
    byHip.set(hip, { companions, variability })
  }

  const gaiaCompanions = new Map<string, StarNote[]>()
  for (const row of readCsv('nss.csv')) {
    const kind = Object.entries(GAIA_ORBIT).find(([key]) => row.solution_type.includes(key))?.[1]
    if (!kind) continue
    const periodDays = num(row.period)
    const list = gaiaCompanions.get(row.source_id) ?? []
    // One orbit per star is plenty; alternatives repeat the same companion.
    if (!list.length) list.push({ text: kind, ...(periodDays ? { periodDays } : {}), source: 'Gaia DR4' })
    gaiaCompanions.set(row.source_id, list)
  }

  const gaiaVariability = new Map<string, StarNote[]>()
  for (const row of readCsv('vari.csv')) {
    const notes = Object.entries(GAIA_VARIABILITY)
      .filter(([column]) => row[column] === 'true')
      .map(([, text]) => ({ text, source: 'Gaia DR4' }))
    if (notes.length) gaiaVariability.set(row.source_id, notes)
  }

  const candidates = new Map<string, string[]>()
  for (const row of readCsv('gaia-planets.csv')) {
    candidates.set(row.source_id, [...(candidates.get(row.source_id) ?? []), row.gaia_candidate_id])
  }

  const planetsBy = { hip: new Map<number, Planet[]>(), gaia: new Map<string, Planet[]>(), hd: new Map<number, Planet[]>() }
  for (const row of readCsv('planets.csv')) {
    const planet: Planet = {
      name: row.pl_name,
      method: row.discoverymethod,
      year: num(row.disc_year) ?? 0,
      ...(num(row.pl_orbper) !== undefined ? { periodDays: num(row.pl_orbper) } : {}),
      ...(num(row.pl_rade) !== undefined ? { radiusEarth: num(row.pl_rade) } : {}),
      ...(num(row.pl_bmasse) !== undefined ? { massEarth: num(row.pl_bmasse) } : {}),
    }
    const hip = num(row.hip_name.replace(/^HIP /, ''))
    const hd = num(row.hd_name.replace(/^HD /, ''))
    const gaia = row.gaia_dr3_id.replace(/^Gaia DR3 /, '')
    if (hip !== undefined) planetsBy.hip.set(hip, [...(planetsBy.hip.get(hip) ?? []), planet])
    else if (gaia) planetsBy.gaia.set(gaia, [...(planetsBy.gaia.get(gaia) ?? []), planet])
    else if (hd !== undefined) planetsBy.hd.set(hd, [...(planetsBy.hd.get(hd) ?? []), planet])
  }

  const counts = { companions: 0, variability: 0, planetHosts: 0, candidateHosts: 0 }

  return {
    counts,
    lookup(hip, gaia, hd) {
      const fromHip = hip !== undefined ? byHip.get(hip) : undefined
      const companions = [...(gaia ? gaiaCompanions.get(gaia) ?? [] : []), ...(fromHip?.companions ?? [])]
      const variability = [...(gaia ? gaiaVariability.get(gaia) ?? [] : []), ...(fromHip?.variability ?? [])]
      const planets =
        (hip !== undefined ? planetsBy.hip.get(hip) : undefined) ??
        (gaia ? planetsBy.gaia.get(gaia) : undefined) ??
        (hd !== undefined ? planetsBy.hd.get(hd) : undefined)
      const planetCandidates = gaia ? candidates.get(gaia) : undefined

      if (companions.length) counts.companions++
      if (variability.length) counts.variability++
      if (planets) counts.planetHosts++
      if (planetCandidates) counts.candidateHosts++

      return {
        ...(companions.length ? { companions } : {}),
        ...(variability.length ? { variability } : {}),
        ...(planets ? { planets } : {}),
        ...(planetCandidates ? { planetCandidates } : {}),
      }
    },
  }
}
