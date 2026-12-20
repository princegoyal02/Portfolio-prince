import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=900,560'],
  defaultViewport: { width: 900, height: 560 },
})
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const tap = () => {
  window.__tap = null
  const origConnect = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (dest, ...rest) {
    if (dest instanceof AudioDestinationNode && !window.__tap) {
      const an = this.context.createAnalyser()
      an.fftSize = 2048
      origConnect.call(this, an)
      window.__tap = an
      window.__ctx = this.context
    }
    return origConnect.call(this, dest, ...rest)
  }
}
const probe = (page) => page.evaluate(() => {
  const an = window.__tap
  if (!an) return { ctx: 'none', rms: 0 }
  const buf = new Float32Array(an.fftSize)
  an.getFloatTimeDomainData(buf)
  let s = 0
  for (const v of buf) s += v * v
  return { ctx: window.__ctx.state, rms: Math.sqrt(s / buf.length), label: document.querySelector('.ctl[aria-pressed]')?.textContent, hint: document.querySelector('.hint')?.textContent }
})
const run = async (name, act) => {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.evaluateOnNewDocument(tap)
  await page.goto('http://localhost:5173/?tier=low&still', { waitUntil: 'networkidle0' })
  await page.waitForFunction(() => document.querySelector('.hud.is-live'), { timeout: 60000 })
  const before = await probe(page)
  await act(page)
  await wait(3500)
  const after = await probe(page)
  await page.close()
  return { name, before, after, errors }
}
const results = []
results.push(await run('mouse click', (p) => p.mouse.click(450, 150)))
results.push(await run('keyboard only', (p) => p.keyboard.press('ArrowLeft')))
results.push(await run('drag (down/move/up)', async (p) => { await p.mouse.move(400, 300); await p.mouse.down(); await p.mouse.move(500, 300); await p.mouse.up() }))
results.push(await run('touch tap', async (p) => { await p.touchscreen.tap(450, 150) }))
console.log(JSON.stringify(results, null, 1))
await browser.close()
