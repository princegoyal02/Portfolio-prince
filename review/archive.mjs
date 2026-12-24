// Archive test: chamber detection, flying to chambers by key / index strip / artifact click,
// the fourth satellite, and screenshots of desktop + mobile. Run: node review/archive.mjs
import puppeteer from 'puppeteer-core'

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--window-size=1200,700'],
  defaultViewport: { width: 1200, height: 700 },
})
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('console: ' + m.text())
})
await page.evaluateOnNewDocument(() => {
  window.__opened = []
  window.open = (u) => {
    window.__opened.push(u)
    return null
  }
})
await page.goto('http://localhost:4173/?tier=high&still&debug', { waitUntil: 'networkidle0' })
await page.waitForFunction(() => document.querySelector('.hud.is-live'), { timeout: 60000 })
await wait(2500)
const state = () =>
  page.evaluate(() => ({
    readout: document.querySelector('.readout__state')?.textContent,
    cell: document.querySelector('.chamber__cell')?.textContent,
    title: document.querySelector('.chamber__title')?.textContent,
    lines: document.querySelectorAll('.chamber__line').length,
    ticks: document.querySelectorAll('.chamber__tick').length,
    on: document.querySelector('.chamber__tick.is-on .chamber__tickname')?.textContent,
    beacons: [...document.querySelectorAll('.beacons__item .beacons__label')].map((e) => e.textContent),
  }))
const report = { errors }
report.initial = await state()
await page.screenshot({ path: 'review/a1_identity.png' })

// key 2 → education
await page.keyboard.press('2')
await wait(3000)
report.afterKey2 = await state()
await page.screenshot({ path: 'review/a2_education.png' })

// index strip click → skills (8)
await page.click('.chamber__tick:nth-child(8)')
await wait(3000)
report.afterTick8 = await state()
await page.screenshot({ path: 'review/a3_skills.png' })

// tab → next (wraps to 1)
await page.keyboard.press('Tab')
await wait(3000)
report.afterTab = await state()

// artifact click → next chamber
await page.mouse.click(600, 250)
await wait(3000)
report.afterArtifactClick = await state()

// a drag changes the chamber by hand
await page.mouse.move(600, 300)
await page.mouse.down()
for (let i = 1; i <= 15; i++) {
  await page.mouse.move(600 + i * 25, 300)
  await wait(16)
}
await page.mouse.up()
await wait(2500)
report.afterDrag = await state()

// 4th satellite: click the LeetCode 600-cell at its projected screen position
const sat = await page.evaluate(() => window.__sat)
report.satScreen = sat
if (sat?.leetcode) {
  const [x, y] = sat.leetcode
  await page.mouse.move(x, y)
  await wait(400)
  const hovered = await page.evaluate(() => document.querySelector('.beacons__item.is-on .beacons__label')?.textContent ?? null)
  await page.mouse.click(x, y)
  await wait(700)
  await page.screenshot({ path: 'review/a4_leetcode.png' })
  report.leetcode = { hovered, opened: await page.evaluate(() => window.__opened) }
}

// mobile
const m = await browser.newPage()
await m.setViewport({ width: 390, height: 780, isMobile: true, hasTouch: true })
await m.goto('http://localhost:4173/?tier=medium&still', { waitUntil: 'networkidle0' })
await m.waitForFunction(() => document.querySelector('.hud.is-live'), { timeout: 60000 })
await wait(2500)
await m.screenshot({ path: 'review/a5_mobile.png' })
await m.tap('.chamber__tick:nth-child(4)')
await wait(3000)
report.mobileAfterTap = await m.evaluate(() => document.querySelector('.chamber__title')?.textContent)
await m.screenshot({ path: 'review/a6_mobile_dpi.png' })

console.log(JSON.stringify(report, null, 1))
await browser.close()
