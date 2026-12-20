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
await page.evaluateOnNewDocument(() => {
  // tap: every connection to the destination is mirrored into an analyser; remember gain nodes
  window.__gains = []
  window.__tap = null
  const origConnect = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (dest, ...rest) {
    if (dest instanceof AudioDestinationNode && !window.__tap) {
      const ctx = this.context
      const an = ctx.createAnalyser()
      an.fftSize = 2048
      origConnect.call(this, an)
      window.__tap = an
    }
    return origConnect.call(this, dest, ...rest)
  }
  const origGain = AudioContext.prototype.createGain
  AudioContext.prototype.createGain = function () {
    const g = origGain.call(this)
    window.__gains.push(g)
    return g
  }
})
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.goto('http://localhost:5173/?tier=low&still', { waitUntil: 'networkidle0' })
await page.waitForFunction(() => document.querySelector('.hud.is-live'), { timeout: 60000 })
await page.mouse.click(450, 150)
await wait(3500) // fade-in is 2.5 s
const rms = async (seconds = 2) => {
  const samples = []
  const end = Date.now() + seconds * 1000
  while (Date.now() < end) {
    samples.push(await page.evaluate(() => {
      const an = window.__tap
      if (!an) return null
      const buf = new Float32Array(an.fftSize)
      an.getFloatTimeDomainData(buf)
      let s = 0
      for (const v of buf) s += v * v
      return Math.sqrt(s / buf.length)
    }))
    await wait(100)
  }
  const valid = samples.filter((v) => v !== null)
  return valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null
}
const setDrone = (v) => page.evaluate((v) => {
  const g = window.__gains.find((g) => Math.abs(g.gain.value - 0.32) < 1e-6 || Math.abs(g.gain.value - 0.7) < 1e-6 || g.__drone)
  if (!g) return false
  g.__drone = true
  g.gain.value = v
  return true
}, v)
const found = await setDrone(0.32)
const levelNew = await rms()
await setDrone(0.7)
await wait(300)
const levelOld = await rms()
await setDrone(0)
await wait(300)
const levelNoDrone = await rms()
const db = (a, b) => (20 * Math.log10(a / b)).toFixed(1)
console.log(JSON.stringify({ found, levelNew, levelOld, levelNoDrone, newVsOld_dB: db(levelNew, levelOld), droneShareNew_dB: db(levelNew, levelNoDrone), errors }))
await browser.close()
