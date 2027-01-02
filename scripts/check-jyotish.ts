/**
 * Drives the Jyotish sister page in a real browser.
 *
 *   npx tsx scripts/check-jyotish.ts [base-url]
 *
 * What a screenshot cannot show: that the page opens on the nakshatras with
 * every rashi, nakshatra and graha present, that one moment drives both the
 * horizon and the grahas, that the precession button lands where it says,
 * and that none of this leaks onto the main page.
 */

import { chromium } from 'playwright'

const BASE = process.argv[2] ?? 'http://localhost:5173/'

async function main() {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const failures: string[] = []
  page.on('pageerror', (error) => failures.push(`pageerror: ${error.message}`))
  const check = (name: string, ok: boolean, detail = '') => {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
    if (!ok) failures.push(name)
  }
  const count = (selector: string) => page.locator(selector).count()

  await page.goto(`${BASE}jyotish/?probe=1`, { waitUntil: 'networkidle', timeout: 60000 })
  await page.waitForSelector('.rail')
  await page.waitForSelector('.graha-table', { timeout: 30000 })
  await page.waitForTimeout(1500)

  const culture = (await page.evaluate(`window.__starmap.getState().catalog.cultureId`)) as string
  check('opens on the Indian nakshatra figures', culture === 'indian', culture)
  check('all 12 rashis are labelled', (await count('.zodiac-rashi')) === 12, `${await count('.zodiac-rashi')}`)
  check('all 27 nakshatras are labelled', (await count('.zodiac-nakshatra')) === 27, `${await count('.zodiac-nakshatra')}`)
  check('all 9 grahas are marked', (await count('.graha-marker')) === 9, `${await count('.graha-marker')}`)
  check('there is no tour on this page', (await count('.tour-caption, .tour')) === 0)

  // One moment for everything: six hours on, the sky has turned under a
  // fixed heading, and the Moon has moved along the zodiac.
  const read = `(() => {
    const s = window.__starmap.getState()
    const T = window.__three
    const f = new T.Vector3(0, 0, -1).applyQuaternion(s.__camera.quaternion)
    const moon = s.grahaPositions.find((g) => g.id === 'chandra')
    return { forward: f.toArray(), moon: moon.direction, moonLon: moon.lonDeg }
  })()`
  type Reading = { forward: number[]; moon: number[]; moonLon: number }
  await page.evaluate(`window.__starmap.getState().setSkyTime(Date.UTC(2027, 0, 1, 12, 0))`)
  await page.waitForTimeout(2500)
  const before = (await page.evaluate(read)) as Reading
  await page.evaluate(`window.__starmap.getState().setSkyTime(Date.UTC(2027, 0, 1, 18, 0))`)
  await page.waitForTimeout(2500)
  const after = (await page.evaluate(read)) as Reading
  const angle = (a: number[], b: number[]) =>
    (Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 180) / Math.PI
  const skyTurn = angle(before.forward, after.forward)
  check('six hours later the sky has turned under the same heading', skyTurn > 30, `${skyTurn.toFixed(1)}°`)
  const moonMove = ((after.moonLon - before.moonLon + 540) % 360) - 180
  check('and the Moon has moved east by about 3°', moonMove > 2 && moonMove < 5, `${moonMove.toFixed(2)}°`)

  // Pick a town by name; a time entered then means clock time there.
  await page.evaluate(`window.__starmap.getState().set('openDrawer', 'view')`)
  await page.getByRole('combobox', { name: 'Search a town or city' }).fill('Poona')
  await page.waitForSelector('.place-results [role=option]', { timeout: 15000 })
  const first = (await page.locator('.place-results [role=option]').first().textContent()) ?? ''
  check('searching an old name finds the town', first.startsWith('Pune'), first)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  const picked = (await page.evaluate(`(() => {
    const s = window.__starmap.getState()
    return { name: s.observerName, zone: s.observerTimeZone, lat: s.observerLatDeg }
  })()`)) as { name: string; zone: string; lat: number }
  check('picking it sets the place and its time zone', picked.zone === 'Asia/Kolkata' && Math.abs(picked.lat - 18.52) < 0.05, `${picked.name} · ${picked.zone}`)

  await page.evaluate(`window.__starmap.getState().set('openDrawer', 'moment')`)
  await page.getByLabel('Date and time').fill('1990-05-17T09:12')
  await page.waitForTimeout(300)
  const birth = (await page.evaluate(`new Date(window.__starmap.getState().skyTime).toISOString()`)) as string
  check('a birth time there is read as IST', birth === '1990-05-17T03:42:00.000Z', birth)

  // The precession explainer's button lands on the coincidence.
  await page.evaluate(`window.__starmap.getState().set('openDrawer', 'jyotish')`)
  await page.getByRole('checkbox', { name: 'Tropical zodiac' }).check()
  await page.getByRole('button', { name: /when they coincided/ }).click()
  await page.waitForTimeout(500)
  const year = (await page.evaluate(`new Date(window.__starmap.getState().skyTime).getUTCFullYear()`)) as number
  check('the precession button goes to the coincidence', year >= 285 && year <= 300, `${year} CE`)

  // A fixed moment rides in the share link.
  await page.waitForTimeout(800)
  const hash = (await page.evaluate('window.location.hash')) as string
  check('the share link carries the moment', /at=0?2\d\d-/.test(hash), hash.slice(0, 80))

  // And none of it leaks onto the main page.
  const main = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await main.goto(`${BASE}?probe=1`, { waitUntil: 'networkidle', timeout: 60000 })
  await main.waitForSelector('.rail')
  await main.waitForTimeout(1500)
  const leaked = await main.locator('.zodiac-tag, .graha-marker, .graha-panel').count()
  check('the main page shows no zodiac or grahas', leaked === 0, `${leaked} elements`)
  const mainCulture = (await main.evaluate(`window.__starmap.getState().catalog.cultureId`)) as string
  check('the main page still opens on the modern figures', mainCulture === 'modern', mainCulture)

  await browser.close()
  if (failures.length > 0) {
    console.log(`\n${failures.length} failure(s)`)
    process.exit(1)
  }
  console.log('\njyotish page OK')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
