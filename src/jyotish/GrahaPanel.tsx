import { NAKSHATRAS, RASHIS, AYANAMSA_SYSTEMS, formatDegrees } from '../lib/jyotish.ts'
import { useStarmap } from '../state/store.ts'
import { formatMoment, useClock, useSkyMoment } from './moment.ts'

type GrahaModule = typeof import('../lib/grahas.ts')

function Position({ rashi, deg, nakshatra, pada }: { rashi: number; deg: number; nakshatra: number; pada: number }) {
  return (
    <>
      <td>
        {RASHIS[rashi].name} <span lang="sa" className="graha-native">{RASHIS[rashi].native}</span>{' '}
        {formatDegrees(deg, false)}
      </td>
      <td>
        {NAKSHATRAS[nakshatra].name} {pada}
      </td>
    </>
  )
}

/**
 * The Lagna and the nine grahas for the page's place and moment: where each
 * sits in the sidereal zodiac, and whether it is retrograde or combust. A
 * graha's name turns the view toward it. The panel says which place and
 * moment it is for, and warns while the place is only a guess.
 */
export function GrahaPanel({ module }: { module: GrahaModule | null }) {
  const ayanamsa = useStarmap((state) => state.ayanamsa)
  const positions = useStarmap((state) => state.grahaPositions)
  const lagna = useStarmap((state) => state.lagnaPosition)
  const following = useStarmap((state) => state.skyTime === null)
  const place = useStarmap((state) => state.observerName)
  const placeChosen = useStarmap((state) => state.observerSet)
  const note = useStarmap((state) => state.momentNote)
  const open = useStarmap((state) => state.grahaPanelOpen)
  const set = useStarmap((state) => state.set)
  const lookToward = useStarmap((state) => state.lookToward)
  const time = useSkyMoment()
  const clock = useClock()

  if (!open) {
    return (
      <button type="button" className="graha-pill panel" onClick={() => set('grahaPanelOpen', true)}>
        Grahas <span lang="sa">ग्रह</span>
      </button>
    )
  }

  return (
    <section className="graha-panel panel" aria-label="Grahas">
      <div className="graha-head">
        <h2 className="graha-title">
          Grahas <span lang="sa">ग्रह</span>
        </h2>
        <button type="button" className="graha-make-chart" onClick={() => set('openDrawer', 'chart')}>
          Make chart
        </button>
        <button type="button" className="image-close" aria-label="Fold the grahas panel" onClick={() => set('grahaPanelOpen', false)}>
          ×
        </button>
      </div>

      <button type="button" className="graha-line" onClick={() => set('openDrawer', 'view')}>
        <span>{place ?? 'Place not chosen'}</span>
        <span className="graha-line-change">change</span>
      </button>
      {!placeChosen && (
        <p className="graha-warning">
          The Lagna and horizon are for a guess at where you are.{' '}
          <button type="button" className="text-button" onClick={() => set('openDrawer', 'view')}>
            Choose the place
          </button>
        </p>
      )}
      <button type="button" className="graha-line" onClick={() => set('openDrawer', 'moment')}>
        <span>
          {formatMoment(time, clock)} {clock.name(time).replace(' Standard Time', ' time')}
        </span>
        <span className="graha-line-change">{following ? 'now · change' : 'change'}</span>
      </button>
      {note && <p className="moment-note">{note}</p>}

      {!module || !positions || !lagna ? (
        <p className="hint">Working out the grahas…</p>
      ) : (
        <table className="graha-table">
          <tbody>
            <tr>
              <th scope="row">
                <button type="button" className="graha-face" onClick={() => lookToward(lagna.direction)} aria-label="Face the Lagna">
                  <span className="graha-dot graha-dot-lagna" aria-hidden="true" />
                  Lagna <span lang="sa" className="graha-native">लग्न</span>
                </button>
              </th>
              <Position rashi={lagna.rashi} deg={lagna.degInRashi} nakshatra={lagna.nakshatra} pada={lagna.pada} />
              <td />
            </tr>
            {module.GRAHAS.map((graha, i) => {
              const p = positions[i]
              return (
                <tr key={graha.id}>
                  <th scope="row">
                    <button type="button" className="graha-face" onClick={() => lookToward(p.direction)} aria-label={`Face ${graha.name}`}>
                      <span className="graha-dot" style={{ background: graha.colour }} aria-hidden="true" />
                      {graha.name} <span lang="sa" className="graha-native">{graha.native}</span>
                    </button>
                  </th>
                  <Position rashi={p.rashi} deg={p.degInRashi} nakshatra={p.nakshatra} pada={p.pada} />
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
        Geocentric · {AYANAMSA_SYSTEMS[ayanamsa].label} ayanamsa · mean nodes · R retrograde, C combust. Choose a
        name to face it.
      </p>
    </section>
  )
}
