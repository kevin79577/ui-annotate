// 依 <dir>/config.json 截圖網頁的每一頁與每個狀態，輸出 <dir>/shots/*.png、shots/manifest.js，並複製標註工具到 <dir>/index.html
// 用法：node shoot.cjs <.ui-annotate 資料夾>
const fs = require('node:fs')
const path = require('node:path')

const dir = path.resolve(process.argv[2] ?? '.ui-annotate')
const cfgFile = path.join(dir, 'config.json')
if (!fs.existsSync(cfgFile)) { console.error(`找不到設定檔：${cfgFile}`); process.exit(2) }
const cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'))
const root = path.dirname(dir) // 專案根目錄（.ui-annotate 的上一層）
const { skillDir, resolvePuppeteer, chromeCandidates, findChrome: locateChrome } = require('./env.cjs')

function loadPuppeteer() {
  const { file, paths } = resolvePuppeteer([cfg.puppeteerFrom && path.resolve(root, cfg.puppeteerFrom), root])
  if (!file) { console.error(`找不到 puppeteer-core（找過：${paths.join('、')}）。請執行 node ${path.join(__dirname, 'setup.cjs')} --install`); process.exit(3) }
  return require(file)
}

function findChrome() {
  const hit = locateChrome(cfg.chrome)
  if (!hit) { console.error(`找不到 Chrome，請在 config.json 設定 "chrome"（找過：${chromeCandidates(cfg.chrome).join('、')}）`); process.exit(4) }
  return hit
}

const wait = (ms) => new Promise((s) => setTimeout(s, ms))
const url = (p) => new URL(p ?? '/', cfg.baseUrl).href

// 動作：{goto} {click} {clickText,in?} {type,text} {press} {wait}
async function run(page, steps = []) {
  for (const s of steps) {
    if (s.goto !== undefined) await page.goto(url(s.goto), { waitUntil: 'load' })
    else if (s.click) { await page.waitForSelector(s.click, { timeout: 5000 }); await page.click(s.click) }
    else if (s.clickText) {
      const ok = await page.evaluate((sel, t) => {
        const el = [...document.querySelectorAll(sel)].find((e) => e.textContent.trim() === t)
        el?.click()
        return !!el
      }, s.in ?? 'button, a, [role=tab], [role=button]', s.clickText)
      if (!ok) throw new Error(`找不到文字為「${s.clickText}」的元素`)
    } else if (s.type) { await page.waitForSelector(s.type, { timeout: 5000 }); await page.type(s.type, String(s.text ?? '')) }
    else if (s.press) await page.keyboard.press(s.press)
    else if (s.wait) await wait(s.wait)
    else throw new Error(`看不懂的動作：${JSON.stringify(s)}`)
    if (!s.wait) await wait(s.after ?? 300)
  }
}

;(async () => {
  const puppeteer = loadPuppeteer()
  const vp = cfg.viewport ?? { width: 1920, height: 1080 }
  const shotsDir = path.join(dir, 'shots')
  fs.mkdirSync(shotsDir, { recursive: true })
  fs.mkdirSync(path.join(dir, 'refs'), { recursive: true }) // 標註工具匯入的參考圖寫到這裡
  const browser = await puppeteer.launch({
    executablePath: findChrome(), headless: true, defaultViewport: vp,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'], // 沒 GPU 也能跑 WebGL（地圖）；允許自動播放，才截得到影片播放中的畫面
  })
  const page = await browser.newPage()
  const shots = [], failed = []

  const shoot = async (p, state) => {
    const id = `${p.key}__${state?.key ?? state?.name ?? 'default'}`.replace(/[^\w.-]/g, '_')
    try {
      await page.goto('about:blank') // 每張都整頁重新載入，前一個狀態不會殘留（hash 路由只換 hash 不會重載）
      await page.goto(url(p.path), { waitUntil: 'load' })
      await wait(p.wait ?? 1200)
      if (state) { await run(page, state.steps); await wait(state.wait ?? 800) }
      await page.screenshot({ path: path.join(shotsDir, id + '.png') })
      shots.push({ id, page: p.name ?? p.key, state: state?.name ?? '預設', file: `shots/${id}.png`, w: vp.width, h: vp.height })
      console.log(`✔ ${p.name ?? p.key} › ${state?.name ?? '預設'}`)
    } catch (e) {
      failed.push(`${p.name ?? p.key} › ${state?.name ?? '預設'}：${e.message}`)
      console.log(`✘ ${p.name ?? p.key} › ${state?.name ?? '預設'}：${e.message}`)
    }
  }
  const shootPage = async (p) => { if (!p.skipDefault) await shoot(p); for (const s of p.states ?? []) await shoot(p, s) }

  try {
    await page.goto(url('/'), { waitUntil: 'load' })
  } catch (e) {
    console.error(`連不到 ${cfg.baseUrl}，dev server 有在跑嗎？（${e.message}）`)
    await browser.close(); process.exit(5)
  }

  for (const p of cfg.pages.filter((p) => p.public)) await shootPage(p) // 不用登入的頁面（例如登入頁）先截
  if (cfg.login) {
    try {
      await page.goto(url(cfg.login.path), { waitUntil: 'load' })
      await wait(cfg.login.waitBefore ?? 800)
      await run(page, cfg.login.steps)
      await wait(cfg.login.wait ?? 2000)
      if (cfg.login.check && !(await page.$(cfg.login.check))) throw new Error(`登入後找不到 ${cfg.login.check}，帳號密碼或步驟可能不對`)
    } catch (e) {
      console.error(`登入失敗：${e.message}`)
      await browser.close(); process.exit(6)
    }
  }
  for (const p of cfg.pages.filter((p) => !p.public)) await shootPage(p)
  await browser.close()

  // file:// 不能 fetch JSON，所以清單寫成 JS 給標註工具用 <script> 載入
  fs.writeFileSync(path.join(shotsDir, 'manifest.js'), `window.UI_SHOTS = ${JSON.stringify({ at: Date.now(), shots }, null, 1)}\n`)
  fs.copyFileSync(path.join(skillDir, 'assets', 'annotate.html'), path.join(dir, 'index.html'))
  console.log(`\n完成 ${shots.length} 張，失敗 ${failed.length} 張`)
  if (failed.length) { console.log(failed.map((f) => '  - ' + f).join('\n')); process.exit(1) }
})()
