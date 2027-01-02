import { useEffect, useState } from 'react'
import { AYANAMSA_SYSTEMS, NAKSHATRAS, RASHIS, formatDegrees } from '../lib/jyotish.ts'
import { formatMoment, useSkyMoment } from './moment.ts'
import { useStarmap } from '../state/store.ts'

type GrahaModule = typeof import('../lib/grahas.ts')

/**
 * The nine grahas for the sky's moment: where each sits in the sidereal
 * zodiac, and whether it is retrograde or combust. Click one to turn the
 * planetarium view toward it. astronomy-engine is loaded only when this opens.
 */
export function GrahaPanel() {
  const ayanamsa = useStarmap((state) => state.ayanamsa)
  const positions = useStarmap((state) => state.grahaPositions)
  const following = useStarmap((state) => state.skyTime === null)
  const timeZone = useStarmap((state) => state.observerTimeZone)
  const set = useStarmap((state) => state.set)
  const lookToward = useStarmap((state) => state.lookToward)
  const [module, setModule] = useState<GrahaModule | null>(null)
  const time = useSkyMoment()

  useEffect(() => {
    void import('../lib/grahas.ts').then(setModule)
  }, [])

  useEffect(() => {
    if (!module) return
    set('grahaPositions', module.grahaPositions(new Date(time), ayanamsa))
  }, [module, time, ayanamsa, set])

  useEffect(() => () => set('grahaPositions', null), [set])

  return (
    <div className="graha-panel panel">
      <div className="graha-head">
        <span className="image-title">Grahas</span>
        <button type="button" className="image-close" aria-label="Close grahas" onClick={() => set('showGrahas', false)}>
          ×
        </button>
      </div>

      <button type="button" className="graha-moment" onClick={() => set('openDrawer', 'moment')}>
        <span>{formatMoment(time, timeZone)}</span>
        <span className="graha-moment-change">{following ? 'now · change' : 'change'}</span>
      </button>

      {!module || !positions ? (
        <p className="hint">Computing…</p>
      ) : (
        <table className="graha-table">
          <tbody>
            {module.GRAHAS.map((graha, i) => {
              const p = positions[i]
              return (
                <tr key={graha.id} onClick={() => lookToward(p.direction)} title={`${graha.english} — look toward it`}>
                  <td>
                    <span className="graha-dot" style={{ background: graha.colour }} />
                    {graha.name}
                    <span className="graha-native">{graha.native}</span>
                  </td>
                  <td>
                    {RASHIS[p.rashi].name} {formatDegrees(p.degInRashi, false)}
                  </td>
                  <td>
                    {NAKSHATRAS[p.nakshatra].name} {p.pada}
                  </td>
                  <td className="graha-flags">
                    {p.retrograde && graha.id !== 'rahu' && graha.id !== 'ketu' && <abbr title="retrograde (vakri)">R</abbr>}
                    {p.combust && <abbr title="combust (asta): too close to the Sun">C</abbr>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      <p className="hint">
        Geocentric · {AYANAMSA_SYSTEMS[ayanamsa].label} ayanamsa · mean nodes · R retrograde, C combust. Click a
        graha to face it.
      </p>
    </div>
  )
}
