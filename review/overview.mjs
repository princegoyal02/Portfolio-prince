import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--window-size=1280,720'],
  defaultViewport: { width: 1280, height: 720 },
})
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.goto('http://localhost:4173/?tier=high&still', { waitUntil: 'networkidle0' })
await page.waitForFunction(() => document.querySelector('.hud.is-live'), { timeout: 60000 })
await wait(6000)
await page.screenshot({ path: 'review/o1_overview.png' })
await page.mouse.move(150, 650)
await wait(800)
await page.screenshot({ path: 'review/o2_station_hover.png' })
const m = await browser.newPage()
await m.setViewport({ width: 390, height: 780, isMobile: true, hasTouch: true })
await m.goto('http://localhost:4173/?tier=medium&still', { waitUntil: 'networkidle0' })
await m.waitForFunction(() => document.querySelector('.hud.is-live'), { timeout: 60000 })
await wait(5000)
await m.screenshot({ path: 'review/o3_mobile_overview.png' })
console.log(JSON.stringify({ errors }))
await browser.close()
