import { AYANAMSA_SYSTEMS, NAKSHATRAS, RASHIS, formatDegrees } from '../lib/jyotish.ts'
import { formatMoment, useSkyMoment } from './moment.ts'
import { useStarmap } from '../state/store.ts'

type GrahaModule = typeof import('../lib/grahas.ts')

/**
 * The nine grahas for the sky's moment: where each sits in the sidereal
 * zodiac, and whether it is retrograde or combust. Click one to turn the
 * planetarium view toward it. astronomy-engine is loaded only when this opens.
 */
export function GrahaPanel({ module }: { module: GrahaModule | null }) {
  const ayanamsa = useStarmap((state) => state.ayanamsa)
  const positions = useStarmap((state) => state.grahaPositions)
  const lagna = useStarmap((state) => state.lagnaPosition)
  const following = useStarmap((state) => state.skyTime === null)
  const timeZone = useStarmap((state) => state.observerTimeZone)
  const set = useStarmap((state) => state.set)
  const lookToward = useStarmap((state) => state.lookToward)
  const time = useSkyMoment()

  return (
    <div className="graha-panel panel">
      <div className="graha-head">
        <span className="image-title">Grahas</span>
        <button type="button" className="graha-make-chart" onClick={() => set('openDrawer', 'chart')}>
          Make chart
        </button>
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
            {lagna && (
              <tr onClick={() => lookToward(lagna.direction)} title="Lagna, the rising degree — look toward it">
                <td>
                  <span className="graha-dot graha-dot-lagna" />
                  Lagna
                  <span className="graha-native">लग्न</span>
                </td>
                <td>
                  {RASHIS[lagna.rashi].name} {formatDegrees(lagna.degInRashi, false)}
                </td>
                <td>
                  {NAKSHATRAS[lagna.nakshatra].name} {lagna.pada}
                </td>
                <td />
              </tr>
            )}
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
