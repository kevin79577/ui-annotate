// 第一次使用的環境檢查：Node 版本、puppeteer-core、Chrome；給了 .ui-annotate 資料夾就順便建好 shots/、refs/ 並加進 .gitignore
// 用法：node setup.cjs [<.ui-annotate 資料夾>] [--install]
//   --install：缺 puppeteer-core 時，裝進 skill 資料夾（不會裝進專案）
// 結束碼：0 環境齊全；3 沒 puppeteer-core；4 沒 Chrome；7 Node 版本太舊；8 安裝失敗
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { skillDir, resolvePuppeteer, chromeCandidates, findChrome } = require('./env.cjs')

const args = process.argv.slice(2), install = args.includes('--install')
const dirArg = args.find((a) => !a.startsWith('--'))
const dir = dirArg && path.resolve(dirArg)
const cfgFile = dir && path.join(dir, 'config.json')
const cfg = cfgFile && fs.existsSync(cfgFile) ? JSON.parse(fs.readFileSync(cfgFile, 'utf8')) : {}
const root = dir && path.dirname(dir)
const ok = (m) => console.log('✔ ' + m), bad = (m) => console.log('✘ ' + m)

// 1. Node：puppeteer-core 需要 18 以上
const major = +process.versions.node.split('.')[0]
if (major < 18) { bad(`Node ${process.versions.node} 太舊，需要 18 以上`); process.exit(7) }
ok(`Node ${process.versions.node}`)

// 2. puppeteer-core
const projectPaths = root ? [cfg.puppeteerFrom && path.resolve(root, cfg.puppeteerFrom), root] : []
let pp = resolvePuppeteer(projectPaths)
if (!pp.file && install) {
  console.log(`… 安裝 puppeteer-core 到 ${skillDir}`)
  // Windows 的 npm 是 npm.cmd，要透過 shell 才叫得到
  const r = spawnSync('npm install --no-audit --no-fund', { cwd: skillDir, stdio: 'inherit', shell: true })
  if (r.status !== 0) { bad('npm install 失敗，請看上面的錯誤訊息'); process.exit(8) }
  pp = resolvePuppeteer(projectPaths)
}
if (!pp.file) { bad(`找不到 puppeteer-core（找過：${pp.paths.join('、')}）。加上 --install 會裝進 ${skillDir}`); process.exit(3) }
ok(`puppeteer-core：${pp.file}`)

// 3. Chrome
const chrome = findChrome(cfg.chrome)
if (!chrome) { bad(`找不到 Chrome，請安裝 Chrome，或在 config.json 設定 "chrome"（找過：${chromeCandidates(cfg.chrome).join('、')}）`); process.exit(4) }
ok(`Chrome：${chrome}`)

// 4. 專案資料夾：shots/ 放截圖、refs/ 放標註工具匯入的參考圖
if (dir) {
  for (const sub of ['shots', 'refs']) fs.mkdirSync(path.join(dir, sub), { recursive: true })
  ok(`資料夾：${path.join(dir, 'shots')}、${path.join(dir, 'refs')}`)
  // config.json 有測試帳密，整個 .ui-annotate/ 不能進 git
  const name = path.basename(dir), gi = path.join(root, '.gitignore')
  const lines = fs.existsSync(gi) ? fs.readFileSync(gi, 'utf8').split(/\r?\n/).map((l) => l.trim()) : []
  if (!fs.existsSync(path.join(root, '.git'))) ok('不是 git repo，略過 .gitignore')
  else if (lines.some((l) => [name, name + '/', '/' + name, '/' + name + '/'].includes(l))) ok(`.gitignore 已排除 ${name}/`)
  else { fs.appendFileSync(gi, (lines.length && lines.at(-1) !== '' ? '\n' : '') + name + '/\n'); ok(`.gitignore 加上 ${name}/`) }
}
console.log('環境齊全')
