import puppeteer from 'puppeteer-core'

const url = process.argv[2] ?? 'http://localhost:4173/?tier=high&debug&still'
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--window-size=900,560'],
  defaultViewport: { width: 900, height: 560 },
})
const page = await browser.newPage()
const logs = []
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message))
page.on('console', (m) => {
  if (!m.text().startsWith('frame')) logs.push(m.type() + ': ' + m.text())
})
await page.evaluateOnNewDocument(() => {
  window.__opened = []
  window.open = (u, t, f) => {
    window.__opened.push([u, t, f])
    return null
  }
})
await page.goto(url, { waitUntil: 'networkidle0' })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.waitForFunction(() => document.querySelector('.hud.is-live'), { timeout: 60000 })
await wait(1500)

const frames = async () => page.evaluate(() => window.__frames)
const out = {}
out.fpsBefore = await (async () => {
  const a = await frames()
  await wait(2000)
  return (await frames()) - a
})()

// click each satellite: the drei label sits ~0.95 units under the polytope
const beacons = await page.$$('.beacon')
out.satellites = []
for (const b of beacons) {
  const rect = await b.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y, label: el.querySelector('.beacon__label')?.textContent }
  })
  // probe upward from the label until the cursor becomes a pointer
  let hit = null
  for (let dy = 20; dy <= 120; dy += 10) {
    await page.mouse.move(rect.x, rect.y - dy)
    await wait(120)
    const cursor = await page.evaluate(() => document.body.style.cursor)
    const hovered = await page.evaluate(() => document.querySelector('.beacons__item.is-on .beacons__label')?.textContent ?? null)
    if (cursor === 'pointer' && hovered === rect.label) {
      hit = { x: rect.x, y: rect.y - dy, hovered }
      break
    }
  }
  if (hit) {
    await page.mouse.click(hit.x, hit.y)
    await wait(700)
  }
  out.satellites.push({ label: rect.label, hit, opened: await page.evaluate(() => window.__opened.length) })
  await page.mouse.move(20, 300)
  await wait(300)
}
await page.screenshot({ path: 'review/t5_satellite.png' })
out.opened = await page.evaluate(() => window.__opened)

// frame-rate across time after interactions
out.timeline = []
for (let i = 0; i < 5; i++) {
  const a = await frames()
  await wait(1000)
  out.timeline.push((await frames()) - a)
}
// artifact click (kick) then frames again
await page.mouse.click(450, 230)
await wait(500)
const a = await frames()
await wait(2000)
out.afterArtifactClick = (await frames()) - a
out.hiddenFlag = await page.evaluate(() => document.hidden)
console.log(JSON.stringify({ out, logs }, null, 1))
await browser.close()
