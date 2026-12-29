/**
 * Loads the full faint field (AT-HYG t2 plus every Gaia DR4 deep-field part)
 * on a real GPU and reports load time, star count and heap, then screenshots.
 *
 *   npx tsx scripts/check-deep-field.mts shots/deep.png [--headed] [--off] [--eval='js']
 *
 * --off leaves the faint field off (for a before/after pair); --eval runs
 * after loading, before the screenshot.
 */

import { chromium } from 'playwright'
const browser = await chromium.launch({ headless: !process.argv.includes("--headed"), args: ["--use-angle=metal", "--enable-gpu"] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors: string[] = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('crash', () => errors.push('CRASH'))
await page.goto('http://localhost:5173/?probe=1', { waitUntil: 'networkidle' })
await page.waitForSelector('canvas')
await page.waitForTimeout(3000)
await page.evaluate(`(() => { const s = window.__starmap.getState(); s.stopTour(); })()`)
const t0 = Date.now()
const script = process.argv.find((a) => a.startsWith('--eval='))?.slice(7)
if (!process.argv.includes('--off')) {
  await page.evaluate(`window.__starmap.getState().enableFaintField()`)
  await page.waitForFunction(`!window.__starmap.getState().fieldLoading`, null, { timeout: 120000 })
}
if (script) await page.evaluate(script)
console.log('loaded in', Date.now() - t0, 'ms; stars', await page.evaluate(`window.__starmap.getState().fieldTiers.reduce((s, t) => s + t.count, 0)`))
await page.waitForTimeout(4000)
const mem = await page.evaluate(`performance.memory ? Math.round(performance.memory.usedJSHeapSize/1e6) : -1`)
console.log('js heap MB', mem)
await page.screenshot({ path: process.argv[2] })
console.log('errors', errors)
await browser.close()
