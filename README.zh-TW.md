# ui-annotate

[English](README.md) | **繁體中文**

給 AI agent 用的 **UI 標註 skill**。agent 把正在跑的網頁逐頁、逐狀態截圖，在瀏覽器打開本機的標註工具；使用者直接在真實截圖上畫框、畫箭頭（修改／刪除／新增／標註）並寫備註，按「📋 複製全部標註」把文字貼回給 agent，agent 再照標註改 UI。

在真實截圖上框出來，比用文字描述 UI 精準得多。

```
agent：setup.cjs ─▶ 寫 config.json ─▶ shoot.cjs ─▶ 開啟 .ui-annotate/index.html
使用者：畫框／箭頭／備註 ─▶ 「📋 複製全部標註」 ─▶ 貼回給 agent
agent：讀 shots/<id>.png＋座標 ─▶ 找到元件 ─▶ 改程式 ─▶ 重新截圖確認
```

- 支援任何用網址打得開的網頁（dev server），不支援桌面程式。
- 支援登入、hash 路由、額外的 UI 狀態（彈窗、分頁）、參考圖、跨頁「把這個搬到那裡」的對應。
- 所有檔案放在專案的 `.ui-annotate/`，會自動加進 `.gitignore`（設定檔裡有測試帳密）。

## 安裝

整個資料夾就是 skill。agent 讀的入口是 `SKILL.md`，裡面的 `<SKILL_DIR>` 指的就是這個資料夾。

**Claude Code**（使用者層級，所有專案都能用）：

```bash
git clone https://github.com/kevin79577/ui-annotate.git ~/.claude/skills/ui-annotate
```

或只給單一專案用：clone 到 `<專案>/.claude/skills/ui-annotate`。用 `/ui-annotate` 或說「我要標 UI」叫出來。

**其他 agent**（Codex、Cursor、Gemini CLI…）：clone 到任意位置，再告訴 agent 去讀它，例如寫在專案的 `AGENTS.md`：

```md
要用截圖標註 UI 時，照 /path/to/ui-annotate/SKILL.md 做（<SKILL_DIR> = /path/to/ui-annotate）。
```

## 需求

- Node.js 18 以上
- Chrome 或 Edge（或在 `config.json` 設定 `"chrome"` 路徑）
- `puppeteer-core`：專案裡有就直接用；沒有的話 `node <SKILL_DIR>/scripts/setup.cjs --install` 會裝進 skill 資料夾（不會裝進你的專案）

## 檔案

| 路徑 | 用途 |
|---|---|
| `SKILL.md` | 給 agent 的說明：流程、`config.json` 格式、怎麼解讀貼回來的標註 |
| `scripts/setup.cjs` | 環境檢查；建立 `.ui-annotate/` 並加進 `.gitignore` |
| `scripts/shoot.cjs` | 依 `config.json` 截圖，寫出 `shots/manifest.js`，複製標註工具 |
| `scripts/env.cjs` | 共用：找 `puppeteer-core` 和 Chrome |
| `assets/annotate.html` | 標註工具（單一檔案、不連網，用 `file://` 開） |

### 結束碼（給 agent 判斷下一步）

| 結束碼 | 意思 |
|---|---|
| 0 | 成功 |
| 1 | 部分截圖失敗（會列出哪幾張） |
| 2 | 沒有 `config.json` |
| 3 | 沒有 `puppeteer-core` → 跑 `setup.cjs --install`（先問使用者） |
| 4 | 找不到 Chrome |
| 5 | 連不到 `baseUrl`（dev server 沒開） |
| 6 | 登入失敗 |
| 7 | Node 版本低於 18 |
| 8 | `npm install` 失敗 |

## 授權

MIT
