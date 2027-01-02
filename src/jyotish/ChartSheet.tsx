import { useRef, useState } from 'react'
import { AYANAMSA_SYSTEMS, NAKSHATRAS, RASHIS, ayanamsaDeg, decimalYear, formatDegrees } from '../lib/jyotish.ts'
import { chartBodies, houseOf } from '../lib/kundli.ts'
import { formatOffset, offsetMinutes, toInputValue, wallTimeAt } from '../lib/zoned-time.ts'
import { useStarmap } from '../state/store.ts'
import { ShareButton } from '../ui/ShareButton.tsx'
import { NorthChart, SkyPicture, SouthChart } from './charts.tsx'
import { downloadPng, downloadSvg, fileStem } from './export.ts'
import { formatMoment, useSkyMoment } from './moment.ts'

function Downloads({ target, stem }: { target: React.RefObject<SVGSVGElement | null>; stem: string }) {
  const [failed, setFailed] = useState(false)
  return (
    <span className="chart-downloads no-print">
      <button
        type="button"
        className="chart-download"
        onClick={() => {
          if (!target.current) return
          setFailed(false)
          downloadPng(target.current, stem).catch(() => setFailed(true))
        }}
      >
        Download PNG
      </button>
      <button type="button" className="chart-download" onClick={() => target.current && downloadSvg(target.current, stem)}>
        SVG
      </button>
      {failed && <span className="chart-download-error">This browser would not make a PNG; the SVG still works.</span>}
    </span>
  )
}

/**
 * Charts for the page's place and moment: North and South Indian rashi
 * charts with whole-sign houses from the Lagna, a table of positions, and a
 * picture of the sky itself. Each drawing downloads as PNG or SVG; the whole
 * sheet prints, or saves as PDF from the print dialog.
 */
export function ChartSheet() {
  const catalog = useStarmap((state) => state.catalog)
  const grahas = useStarmap((state) => state.grahaPositions)
  const lagna = useStarmap((state) => state.lagnaPosition)
  const title = useStarmap((state) => state.chartTitle)
  const timeZone = useStarmap((state) => state.observerTimeZone)
  const place = useStarmap((state) => state.observerName)
  const lat = useStarmap((state) => state.observerLatDeg)
  const lon = useStarmap((state) => state.observerLonDeg)
  const ayanamsa = useStarmap((state) => state.ayanamsa)
  const set = useStarmap((state) => state.set)
  const time = useSkyMoment()
  const north = useRef<SVGSVGElement>(null)
  const south = useRef<SVGSVGElement>(null)
  const sky = useRef<SVGSVGElement>(null)

  if (!catalog || !grahas || !lagna) return <p className="hint">Working out the chart…</p>

  const bodies = chartBodies(lagna, grahas)
  const when = `${formatMoment(time, timeZone)}, ${formatOffset(offsetMinutes(time, timeZone))}`
  const coordinates = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'} ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`
  const where = place ?? coordinates
  const shortWhere = place ? place.split(',')[0] : coordinates
  const heading = title.trim() || 'Rashi chart'
  const isoDate = toInputValue(wallTimeAt(time, timeZone)).slice(0, 10)
  const ayanamsaText = `${AYANAMSA_SYSTEMS[ayanamsa].label} ${formatDegrees(ayanamsaDeg(ayanamsa, decimalYear(new Date(time))), false)}`

  return (
    <div className="chart-sheet">
      <div className="chart-controls no-print">
        <input
          className="chart-title-input"
          aria-label="Chart title"
          placeholder="Title, e.g. whose birth chart this is"
          value={title}
          maxLength={80}
          onChange={(event) => set('chartTitle', event.target.value)}
        />
        <div className="button-row">
          <button type="button" className="button" onClick={() => window.print()}>
            Print or save PDF
          </button>
          <ShareButton />
        </div>
        <p className="hint">
          For {shortWhere} at {when}. Change the place in Sky and the date and time in Moment; everything here
          follows.
        </p>
      </div>

      <article className="chart-paper">
        <header className="chart-head">
          <h2>{heading}</h2>
          <p>{when}</p>
          <p>
            {where}
            {place ? ` · ${coordinates}` : ''}
          </p>
          <p>{ayanamsaText} ayanamsa · whole-sign houses · geocentric grahas · mean nodes</p>
        </header>

        <div className="chart-pair">
          <figure>
            <NorthChart ref={north} bodies={bodies} lagnaRashi={lagna.rashi} caption={[heading, `${shortWhere} · ${isoDate}`]} />
            <figcaption>
              North Indian <Downloads target={north} stem={fileStem(title, isoDate, 'north')} />
            </figcaption>
          </figure>
          <figure>
            <SouthChart ref={south} bodies={bodies} lagnaRashi={lagna.rashi} caption={[heading, isoDate, shortWhere]} />
            <figcaption>
              South Indian <Downloads target={south} stem={fileStem(title, isoDate, 'south')} />
            </figcaption>
          </figure>
        </div>

        <table className="chart-table">
          <thead>
            <tr>
              <th scope="col">Graha</th>
              <th scope="col">Position</th>
              <th scope="col">Nakshatra</th>
              <th scope="col">House</th>
              <th scope="col">
                <abbr title="R retrograde, C combust">Notes</abbr>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">
                Lagna <span lang="sa">लग्न</span>
              </th>
              <td>
                {RASHIS[lagna.rashi].name} {formatDegrees(lagna.degInRashi, false)}
              </td>
              <td>
                {NAKSHATRAS[lagna.nakshatra].name}, pada {lagna.pada}
              </td>
              <td>1</td>
              <td />
            </tr>
            {grahas.map((g) => (
              <tr key={g.id}>
                <th scope="row">
                  {g.name} <span lang="sa">{g.native}</span>
                </th>
                <td>
                  {RASHIS[g.rashi].name} {formatDegrees(g.degInRashi, false)}
                </td>
                <td>
                  {NAKSHATRAS[g.nakshatra].name}, pada {g.pada}
                </td>
                <td>{houseOf(g.rashi, lagna.rashi)}</td>
                <td>
                  {[g.retrograde && g.id !== 'rahu' && g.id !== 'ketu' ? 'R' : '', g.combust ? 'C' : '']
                    .filter(Boolean)
                    .join(' ')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <figure className="chart-sky">
          <SkyPicture
            ref={sky}
            catalog={catalog}
            grahas={grahas}
            lagna={lagna}
            latDeg={lat}
            lonDeg={lon}
            time={time}
            ayanamsa={ayanamsa}
            heading={`The sky above ${shortWhere}`}
            caption={`${when} · north up, east left`}
          />
          <figcaption>
            Sky picture <Downloads target={sky} stem={fileStem(title, isoDate, 'sky')} />
          </figcaption>
        </figure>

        <footer className="chart-foot">
          Positions only: this page computes where things are and makes no predictions. starmap · Jyotish sky
        </footer>
      </article>
    </div>
  )
}
