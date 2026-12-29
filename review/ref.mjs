import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--window-size=1280,720'],
  defaultViewport: { width: 1280, height: 720 },
})
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const page = await browser.newPage()
await page.goto('https://www.moneygoyal.in/', { waitUntil: 'networkidle2', timeout: 90000 })
await wait(9000)
await page.screenshot({ path: 'review/ref1.png' })
const info = await page.evaluate(() => ({
  title: document.title,
  text: document.body.innerText.slice(0, 3000),
  canvases: document.querySelectorAll('canvas').length,
  fonts: [...new Set([...document.querySelectorAll('*')].slice(0, 400).map((e) => getComputedStyle(e).fontFamily))].slice(0, 8),
  bg: getComputedStyle(document.body).backgroundColor,
  links: [...document.querySelectorAll('a')].map((a) => a.href + ' | ' + a.innerText.trim()).slice(0, 20),
  buttons: [...document.querySelectorAll('button')].map((b) => b.innerText.trim()).slice(0, 20),
}))
await wait(6000)
await page.mouse.move(640, 360)
await page.mouse.down()
await page.mouse.move(900, 360, { steps: 10 })
await page.mouse.up()
await wait(3000)
await page.screenshot({ path: 'review/ref2.png' })
await page.evaluate(() => window.scrollTo(0, 2000))
await wait(2500)
await page.screenshot({ path: 'review/ref3.png' })
console.log(JSON.stringify(info, null, 1))
await browser.close()
