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
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('console: ' + m.text())
})
await page.goto('http://localhost:4173/?tier=high&still', { waitUntil: 'networkidle0' })
await page.waitForFunction(() => document.querySelector('.hud.is-live'), { timeout: 60000 })
await wait(2500)
const state = () =>
  page.evaluate(() => ({
    read: !!document.querySelector('.hud.is-read'),
    num: document.querySelector('.slide__num')?.textContent,
    title: document.querySelector('.slide__title')?.textContent,
    lines: document.querySelectorAll('.slide__line').length,
    invite: !!document.querySelector('.archive-open'),
    readout: document.querySelector('.readout__state')?.textContent,
  }))
const report = { errors }
report.overview = await state()
await page.screenshot({ path: 'review/s1_overview.png' })

await page.click('.archive-open')
await wait(3200)
report.opened = await state()
await page.screenshot({ path: 'review/s2_slide1.png' })

await page.mouse.move(900, 300)
await page.mouse.wheel({ deltaY: 300 })
await wait(3200)
report.afterWheel = await state()
await page.screenshot({ path: 'review/s3_slide2.png' })

await page.keyboard.press('ArrowRight')
await wait(3200)
report.afterArrow = await state()

await page.keyboard.press('5')
await wait(3200)
report.afterKey5 = await state()
await page.screenshot({ path: 'review/s4_slide5.png' })

await page.click('.pager__tick:nth-child(7)')
await wait(3200)
report.afterTick7 = await state()
await page.screenshot({ path: 'review/s5_slide7.png' })

// dragging while reading still turns the lattice (chamber may change)
await page.mouse.move(900, 350)
await page.mouse.down()
for (let i = 1; i <= 10; i++) {
  await page.mouse.move(900 + i * 20, 350)
  await wait(16)
}
await page.mouse.up()
await wait(1500)
report.afterDrag = await state()

await page.keyboard.press('Escape')
await wait(2500)
report.afterEsc = await state()
await page.screenshot({ path: 'review/s6_back.png' })

// mobile reading
const m = await browser.newPage()
await m.setViewport({ width: 390, height: 780, isMobile: true, hasTouch: true })
await m.goto('http://localhost:4173/?tier=medium&still', { waitUntil: 'networkidle0' })
await m.waitForFunction(() => document.querySelector('.hud.is-live'), { timeout: 60000 })
await wait(2000)
await m.tap('.archive-open')
await wait(3200)
report.mobileOpened = await m.evaluate(() => document.querySelector('.slide__title')?.textContent)
await m.screenshot({ path: 'review/s7_mobile_slide.png' })
// vertical swipe → next
await m.touchscreen.touchStart(200, 600)
await m.touchscreen.touchMove(200, 450)
await m.touchscreen.touchEnd()
await wait(3200)
report.mobileAfterSwipe = await m.evaluate(() => document.querySelector('.slide__title')?.textContent)
await m.screenshot({ path: 'review/s8_mobile_slide2.png' })

console.log(JSON.stringify(report, null, 1))
await browser.close()
