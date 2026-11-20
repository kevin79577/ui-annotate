// 執行環境：找 puppeteer-core 和 Chrome。shoot.cjs（截圖）與 setup.cjs（第一次使用的檢查）共用
const fs = require('node:fs')
const path = require('node:path')

const skillDir = path.resolve(__dirname, '..')

// 先找專案（含 config 的 puppeteerFrom），最後找 skill 自己的 node_modules（setup.cjs --install 裝在這裡）
function resolvePuppeteer(projectPaths = []) {
  const paths = [...projectPaths.filter(Boolean), skillDir]
  try { return { file: require.resolve('puppeteer-core', { paths }), paths } } catch { return { file: null, paths } }
}

function chromeCandidates(custom) {
  if (custom) return [custom]
  return {
    win32: ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'],
    darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'],
    linux: ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'],
  }[process.platform] ?? []
}

const findChrome = (custom) => chromeCandidates(custom).find((p) => p && fs.existsSync(p))

module.exports = { skillDir, resolvePuppeteer, chromeCandidates, findChrome }
