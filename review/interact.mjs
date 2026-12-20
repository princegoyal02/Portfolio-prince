// Interaction test for the Hyperlattice build: drives a real (headless) Edge through
// the intro, drag / wheel / keyboard rotation, satellite hover + click, the secret
// word, the gravity pulse and tab-hidden pausing. Run: node review/interact.mjs
import puppeteer from 'puppeteer-core'

const url = process.argv[2] ?? 'http://localhost:4173/?tier=high&debug'
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--window-size=900,560'],
  defaultViewport: { width: 900, height: 560 },
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('console: ' + m.text())
})
const opened = []
await page.evaluateOnNewDocument(() => {
  window.__opened = []
  window.open = (u, t, f) => {
    window.__opened.push([u, t, f])
    return null
  }
})
await page.goto(url, { waitUntil: 'networkidle0' })

const state = async () =>
  page.evaluate(() => {
    const read = (k) => document.querySelector(`.readout__row:nth-child(${k}) .readout__v`)?.textContent
    return {
      hud: document.querySelector('.hud')?.className,
      xw: read(1),
      yw: read(2),
      zw: read(3),
      state: document.querySelector('.readout__state')?.textContent,
      hint: document.querySelector('.hint')?.textContent,
      opened: window.__opened,
      frames: window.__frames,
    }
  })

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const report = []
const step = async (name, fn) => {
  await fn()
  const s = await state()
  report.push({ name, ...s })
}

await step('after load (intro running)', () => wait(1500))
// wait until live
await page.waitForFunction(() => document.querySelector('.hud.is-live'), { timeout: 60000 })
await step('live', () => wait(500))
await page.screenshot({ path: 'review/t1_live.png' })

await step('drag horizontally (XW)', async () => {
  await page.mouse.move(450, 280)
  await page.mouse.down()
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(450 + i * 20, 280)
    await wait(16)
  }
  await page.mouse.up()
  await wait(600)
})
await page.screenshot({ path: 'review/t2_dragged.png' })

await step('wheel (ZW)', async () => {
  await page.mouse.wheel({ deltaY: 400 })
  await wait(800)
})
await step('arrow keys', async () => {
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await wait(800)
})
await step('realign (R)', async () => {
  await page.keyboard.press('r')
  await wait(2500)
})
await step('secret word → unfold', async () => {
  await page.keyboard.type('prince', { delay: 40 })
  await wait(2500)
})
await page.screenshot({ path: 'review/t3_unfolded.png' })
await step('secret word again → fold', async () => {
  await page.keyboard.type('prince', { delay: 40 })
  await wait(1500)
})
await step('click HUD beacon (GitHub)', async () => {
  // real anchor: intercept navigation by checking href/target instead of following
  const a = await page.$('.beacons__item')
  const href = await a.evaluate((el) => [el.href, el.target, el.rel])
  report.push({ name: 'beacon anchor', href })
})
await step('hover + click a satellite via canvas', async () => {
  // scan the canvas for a satellite hit target: move the mouse across a grid and see where the cursor becomes pointer
  const hits = []
  for (let y = 120; y <= 440; y += 40) {
    for (let x = 60; x <= 840; x += 40) {
      await page.mouse.move(x, y)
      await wait(30)
      const cursor = await page.evaluate(() => document.body.style.cursor)
      if (cursor === 'pointer') hits.push([x, y])
    }
  }
  report.push({ name: 'pointer hits', count: hits.length, sample: hits.slice(0, 6) })
  if (hits.length) {
    const [x, y] = hits[hits.length - 1]
    await page.mouse.move(x, y)
    await wait(300)
    await page.mouse.click(x, y)
    await wait(1200)
  }
})
await page.screenshot({ path: 'review/t4_activated.png' })
await step('double-click void (pulse)', async () => {
  await page.mouse.click(120, 500, { clickCount: 2 })
  await wait(800)
})
await step('sound toggle (M)', async () => {
  await page.keyboard.press('m')
  await wait(300)
  const on = await page.evaluate(() => document.querySelector('.ctl[aria-pressed]')?.getAttribute('aria-pressed'))
  report.push({ name: 'audio pressed', on })
  await page.keyboard.press('m')
})
await step('hidden tab → frameloop paused', async () => {
  const before = await page.evaluate(() => window.__frames)
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await wait(1500)
  const mid = await page.evaluate(() => window.__frames)
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: false, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await wait(1000)
  const after = await page.evaluate(() => window.__frames)
  report.push({ name: 'frames while hidden', before, mid, after })
})

console.log(JSON.stringify({ report, errors }, null, 1))
await browser.close()
