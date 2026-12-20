import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=900,560', '--autoplay-policy=no-user-gesture-required'],
  defaultViewport: { width: 900, height: 560 },
})
const page = await browser.newPage()
const logs = []
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message))
await page.goto('http://localhost:4173/?tier=high&debug&still', { waitUntil: 'networkidle0' })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.waitForFunction(() => document.querySelector('.hud.is-live'), { timeout: 60000 })
const frames = async () => page.evaluate(() => window.__frames)
const sample = async () => { const a = await frames(); await wait(1500); return (await frames()) - a }
const before = await sample()
await page.click('.ctl[aria-pressed]')
await wait(500)
const state = await page.evaluate(() => document.querySelector('.ctl[aria-pressed]')?.getAttribute('aria-pressed'))
const during = await sample()
await page.keyboard.press('m')
await wait(500)
const after = await sample()
console.log(JSON.stringify({ before, state, during, after, logs }))
await browser.close()
