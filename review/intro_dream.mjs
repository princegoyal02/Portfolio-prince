import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=900,560'],
  defaultViewport: { width: 900, height: 560 },
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.goto('http://localhost:4173/?tier=high&debug', { waitUntil: 'networkidle0' })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(1600)
await page.screenshot({ path: 'review/t6_intro.png' })
await page.waitForFunction(() => document.querySelector('.hud.is-live'), { timeout: 60000 })
await wait(37000)
const state = await page.evaluate(() => document.querySelector('.readout__state')?.textContent)
await page.screenshot({ path: 'review/t7_dreaming.png' })
await page.mouse.move(400, 300)
await page.mouse.down(); await page.mouse.move(420, 300); await page.mouse.up()
await wait(400)
const woke = await page.evaluate(() => document.querySelector('.readout__state')?.textContent)
console.log(JSON.stringify({ state, woke, errors }))
await browser.close()
