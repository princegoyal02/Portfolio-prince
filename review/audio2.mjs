import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=900,560', '--autoplay-policy=no-user-gesture-required'],
  defaultViewport: { width: 900, height: 560 },
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const pressed = () => page.evaluate(() => document.querySelector('.ctl[aria-pressed]')?.getAttribute('aria-pressed'))
const hint = () => page.evaluate(() => document.querySelector('.hint')?.textContent)
await page.goto('http://localhost:5173/?tier=high&still', { waitUntil: 'networkidle0' })
await page.waitForFunction(() => document.querySelector('.hud.is-live'), { timeout: 60000 })
const beforeClick = await pressed()
await page.mouse.click(450, 150)
await wait(800)
const afterClick = await pressed()
const hintAfter = await hint()
const ctxState = await page.evaluate(() => (window.AudioContext ? 'has AudioContext' : 'none'))
await page.keyboard.press('m')
await wait(400)
const afterMute = await pressed()
await page.reload({ waitUntil: 'networkidle0' })
await page.waitForFunction(() => document.querySelector('.hud.is-live'), { timeout: 60000 })
await page.mouse.click(450, 150)
await wait(800)
const afterReloadClick = await pressed()
await page.evaluate(() => localStorage.clear())
console.log(JSON.stringify({ beforeClick, afterClick, hintAfter, ctxState, afterMute, afterReloadClick, errors }))
await browser.close()
