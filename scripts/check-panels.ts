/**
 * Drives real pointer, keyboard and touch input to check the icon rail.
 *
 *   npx tsx scripts/check-panels.ts [url]
 *
 * Screenshots cannot show any of this: what matters is that the sky starts
 * clear, that one drawer opens at a time and closes the ways it promises to,
 * that a finger can work it, and that nothing it opens covers the rest.
 */

import { chromium } from 'playwright'

const URL = process.argv[2] ?? 'http://localhost:5173/?probe=1'

const rect = (selector: string) => `(() => {
  const el = document.querySelector('${selector}')
  if (!el) return null
  const r = el.getBoundingClientRect()
  return { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) }
})()`

type Rect = { left: number; right: number; top: number; bottom: number } | null

async function main() {
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  // hasTouch so the rail can be tapped the way a phone would tap it.
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, hasTouch: true })

  const failures: string[] = []
  page.on('pageerror', (error) => failures.push(`pageerror: ${error.message}`))

  const check = (name: string, ok: boolean, detail = '') => {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
    if (!ok) failures.push(name)
  }

  const measure = (selector: string) => page.evaluate(rect(selector)) as Promise<Rect>

  /**
   * Polls until a measurement satisfies the predicate. CSS transitions only
   * advance on a rendered frame, and under software WebGL this page renders
   * them slowly, so a fixed sleep measures the machine rather than the app.
   */
  const settles = async <T,>(read: () => Promise<T>, ok: (value: T) => boolean) => {
    const deadline = Date.now() + 5000
    let value = await read()
    while (!ok(value) && Date.now() < deadline) {
      await page.waitForTimeout(100)
      value = await read()
    }
    return value
  }

  await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 })
  await page.waitForSelector('.rail')
  // The store handle is dev-only. Against production, dismiss the intro the
  // way a visitor would instead.
  const hasStore = (await page.evaluate(`typeof window.__starmap`)) === 'function'
  if (hasStore) await page.evaluate(`window.__starmap.getState().stopTour()`)
  else await page.keyboard.press('Escape')
  await page.waitForTimeout(1200)

  check('the sky starts clear: no drawer open', (await measure('.drawer')) === null)
  const buttons = page.locator('.rail-button')
  check('the rail offers six drawers', (await buttons.count()) === 6, `${await buttons.count()} buttons`)

  const hudClosed = (await measure('.hud'))?.left ?? -1

  await page.getByRole('button', { name: 'Layers' }).click()
  const layers = await settles(() => measure('.drawer'), (r) => r !== null)
  check('clicking an icon opens its drawer', layers !== null)
  check(
    'the open icon shows it is pressed',
    (await page.getByRole('button', { name: 'Layers' }).getAttribute('aria-pressed')) === 'true',
  )

  const hudOpen = await settles(() => measure('.hud').then((r) => r?.left ?? -1), (v) => v >= (layers?.right ?? 0))
  check('the HUD steps aside for the drawer', hudOpen >= (layers?.right ?? 0), `${hudClosed}px -> ${hudOpen}px`)

  const bar = await settles(() => measure('.top-bar'), (r) => (r?.left ?? 0) >= (layers?.right ?? 0))
  check('the search bar clears the drawer', (bar?.left ?? 0) >= (layers?.right ?? 0), `bar starts at ${bar?.left}px`)

  await page.getByRole('button', { name: 'Figures' }).click()
  await page.waitForTimeout(300)
  check('another icon swaps drawers, one at a time', (await page.locator('.drawer').count()) === 1)
  check('the figure list is there', await page.locator('.constellation-list').isVisible())

  await page.getByRole('button', { name: 'Figures' }).click()
  await page.waitForTimeout(300)
  check('clicking the open icon closes it', (await measure('.drawer')) === null)

  await page.getByRole('button', { name: 'Time' }).click()
  await page.waitForTimeout(300)
  await page.mouse.click(700, 400)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  check('Esc closes the drawer', (await measure('.drawer')) === null)

  const railButton = await page.getByRole('button', { name: 'Display' }).boundingBox()
  check('rail buttons are finger-sized', (railButton?.height ?? 0) >= 40, `${railButton?.height ?? 0}px tall`)

  /* Phone width: the drawer covers the sky, and the search bar clears the rail. */
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(900)
  const phoneBar = await measure('.top-bar')
  const rail = await measure('.rail')
  check('on a phone the search bar clears the rail', (phoneBar?.left ?? 0) >= (rail?.right ?? 999), `${phoneBar?.left}px vs ${rail?.right}px`)

  await page.getByRole('button', { name: 'View' }).tap()
  const phoneDrawer = await settles(() => measure('.drawer'), (r) => r !== null)
  check('tapping an icon opens its drawer', phoneDrawer !== null)
  check('the drawer fits the phone', (phoneDrawer?.right ?? 999) <= 390, `right edge ${phoneDrawer?.right}px`)

  await browser.close()

  if (failures.length > 0) {
    console.log(`\n${failures.length} failure(s)`)
    process.exit(1)
  }
  console.log('\nicon rail OK')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
