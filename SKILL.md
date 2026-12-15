---
name: ui-annotate
description: 把正在跑的網頁（dev server）逐頁截圖，做成可以在瀏覽器上畫框、畫箭頭、分類（修改／刪除／新增）並寫備註的標註工具，使用者標完後把文字貼回來，再照標註改 UI。使用者說「標註畫面」「更新畫面」「我要標 UI」「截圖讓我標註」「/ui-annotate」，或貼回以「UI 修改標註」開頭的文字時使用。只支援用網址打得開的網頁，不支援桌面程式。
---

# UI 標註

> `<SKILL_DIR>` = 這份 SKILL.md 所在的資料夾（例如 Claude Code 是 `~/.claude/skills/ui-annotate`）。執行指令時換成實際路徑。

讓使用者在真實截圖上標出要改的地方，比用文字描述 UI 精準。檔案都放在專案的 `.ui-annotate/`（不進 git）。

```
<專案根目錄>/.ui-annotate/
├── config.json      網址、登入、頁面、狀態（含測試帳密，所以整個資料夾要 gitignore）
├── index.html       標註工具（每次截圖時從 skill 複製，會覆蓋）
├── shots/           截圖與 manifest.js
└── refs/            使用者在工具裡匯入的參考圖（工具直接寫進來）
```

專案根目錄 = git repo 根目錄（`git rev-parse --show-toplevel`），不是 git repo 就用目前目錄。

## 流程

### A. 第一次使用（沒有 `.ui-annotate/config.json`）

0. **環境檢查**（每台電腦第一次用都要做）：
   ```bash
   node <SKILL_DIR>/scripts/setup.cjs
   ```
   - 結束碼：0 齊全；3 沒 `puppeteer-core`；4 沒 Chrome；7 Node 低於 18；8 安裝失敗
   - **3**：先問使用者，同意後執行 `node <SKILL_DIR>/scripts/setup.cjs --install`（照 skill 的 `package.json` 裝進 skill 資料夾，不會裝進專案）
   - **4**：請使用者裝 Chrome，或之後在 `config.json` 填 `chrome` 路徑（Edge 也可以）
   - **7**：請使用者更新 Node，不要自己裝
1. **偵測**：讀程式碼找出
   - dev server 指令和網址（`package.json` scripts、vite/next 設定的 port）
   - 所有頁面路由（router 設定、`pages/`、選單清單）；hash 路由寫成 `/#/xxx`
   - 登入方式：登入頁的輸入框選擇器、送出按鈕、測試帳號（mock 資料、README、登入頁上列的快速帳號）；登入後一定會出現的元素（例如側欄）當 `check`
   - 需要另外截的狀態（彈窗、分頁、展開、切換模式），只列明顯的，其他問使用者
   - `puppeteer-core` 在哪個子資料夾的 `node_modules`（填 `puppeteerFrom`）
2. **給使用者確認**：用表格列出網址、登入帳號、頁面清單（含狀態），問要不要增減。**確認後**才寫 `config.json`。
3. **建資料夾＋gitignore**：
   ```bash
   node <SKILL_DIR>/scripts/setup.cjs "<專案根目錄>/.ui-annotate"
   ```
   會再檢查一次環境（這次連 `puppeteerFrom`、`chrome` 設定一起看），建好 `shots/`、`refs/`，並在 git repo 的 `.gitignore` 加上 `.ui-annotate/`（已經有就不動）。
4. 進入 B。

### B. 截圖（「更新畫面」從這裡開始）

1. 確認 dev server 有在跑（`curl -s -o /dev/null -w "%{http_code}" <baseUrl>`）。**沒在跑就問使用者**要不要幫忙開，不要自己開。也要確認它連的後端跟設定檔的帳號對得上（例如試打一次登入 API）。
2. 執行：
   ```bash
   node <SKILL_DIR>/scripts/shoot.cjs "<專案根目錄>/.ui-annotate"
   ```
   - 結束碼：0 全部成功；1 部分失敗（會列出哪幾張）；2 沒設定檔；3 沒 puppeteer-core；4 沒 Chrome；5 連不到網址；6 登入失敗
   - 3 或 4：回到 A 的第 0 步跑 `setup.cjs`（缺 `puppeteer-core` 要**先問使用者**再加 `--install`）
3. 至少打開一兩張截圖看（Read 圖片），確認不是登入頁、不是空白、沒有東西互相蓋住。有明顯壞掉的畫面要告訴使用者。
4. 用瀏覽器打開 `.ui-annotate/index.html`（Windows：`cmd //c start "" "<Windows 路徑>"`；macOS：`open`）。
5. 回覆使用者：工具路徑、截了哪些頁面／狀態、怎麼用（下面「工具操作」）、標完按「📋 複製全部標註」貼回來。

舊標註存在瀏覽器 localStorage，重新截圖會保留。截圖畫面變化很大時提醒使用者：對不上的舊框可以刪掉或按「清除這張」。

### C. 收到標註

使用者貼回的文字長這樣：

```
UI 修改標註（座標以截圖像素為準，截圖 1920×1080）

## 儀表板 › 預設（dashboard__default）
#1 [刪除] 框 (x:1710 y:82 w:187 h:56)：拿掉這個按鈕
#2 [修改] 箭頭 從 (300,120) → 到 (900,120)：這塊移到右邊
```

1. 打開對應的截圖（`shots/<id>.png`），對照座標找出是哪個元件，再找到程式碼位置。
   - 標題是 `## 📎 參考圖 › <檔名>` 的是參考圖：打開 `.ui-annotate/refs/<檔名>` 看；標題寫「還沒存到資料夾」就請使用者把圖貼進對話或去工具按橘色按鈕選資料夾。參考別人的設計時取版面和感覺，不照抄對方的品牌元素。
   - 行尾有 `🔗 對應「頁 › 狀態」#N` 的是跨頁搬移：兩張截圖都要打開對照，一邊是要搬的東西，一邊是要放的位置。
2. 不確定框到的是哪個元件、或備註有兩種以上解讀時，先問，不要猜。
   - `[修改]`、`[新增]` 的說明是「（未填）」：**一定先問使用者要怎麼改**，不要自己猜；可以一次把所有未填的列出來問。`[刪除]` 未填視為刪掉框到的東西。
   - `[標註]` 不是要改的地方，只是替畫面上的東西取名；其他標註說明裡的 `#編號` 指的是同一張截圖的那個標註（例如「移到 #1 旁邊」），`#?` 表示引用的標註已被刪除，要問。
3. 改完照專案慣例驗證（build、lint、測試），並重新截圖確認改到的畫面。
4. 回覆時用表格逐項對照「標註 → 做法」，沒做的要寫原因。

## config.json 格式

```json
{
  "baseUrl": "http://localhost:5173",
  "devCommand": "cd web && npm run dev",
  "puppeteerFrom": "web",
  "viewport": { "width": 1920, "height": 1080 },
  "login": {
    "path": "/",
    "steps": [
      { "type": "input[autocomplete=username]", "text": "admin" },
      { "type": "input[type=password]", "text": "x" },
      { "click": "button.btn-primary" }
    ],
    "wait": 2500,
    "check": ".sidebar"
  },
  "pages": [
    { "key": "login", "name": "登入", "path": "/", "public": true },
    { "key": "dashboard", "name": "儀表板", "path": "/#/dashboard", "wait": 5000,
      "states": [{ "key": "modal", "name": "新增視窗", "steps": [{ "click": ".btn-add" }] }] }
  ]
}
```

| 欄位 | 說明 |
|---|---|
| `baseUrl` | 網址；`path` 以它為基準 |
| `devCommand` | 只是給人看的備忘，腳本不會執行 |
| `puppeteerFrom` | 選填，`puppeteer-core` 所在的子資料夾（相對專案根目錄） |
| `chrome` | 選填，Chrome 執行檔路徑；沒填會找常見位置 |
| `viewport` | 選填，預設 1920×1080 |
| `login` | 選填，沒有就不登入。`path` 登入頁、`steps` 動作、`wait` 登入後等多久（ms）、`check` 登入成功一定會出現的選擇器 |
| `pages[].key` | 英數字，用在檔名 |
| `pages[].name` | 工具上顯示的頁面名稱 |
| `pages[].public` | `true` = 登入前截（例如登入頁） |
| `pages[].wait` | 載入後等多久再截（ms，預設 1200）；有地圖、動畫的頁面要加長 |
| `pages[].states` | 額外狀態，每個 `{ key, name, steps, wait? }`；每個狀態都從頁面重新載入開始，不會互相影響 |
| `pages[].skipDefault` | `true` = 不截預設狀態，只截 `states` |

**動作（steps）**，每個動作後預設等 300ms（可用 `after` 改）：

| 動作 | 範例 |
|---|---|
| 點擊選擇器 | `{ "click": ".btn-add" }` |
| 點擊文字 | `{ "clickText": "設定" }`，可加 `"in": ".tabs button"` 限定範圍 |
| 輸入文字 | `{ "type": "input[name=q]", "text": "abc" }` |
| 按鍵 | `{ "press": "Enter" }` |
| 等待 | `{ "wait": 1000 }` |
| 換網址 | `{ "goto": "/#/settings" }` |

使用者用講的要加狀態（例如「使用者頁加一個打開新增視窗的狀態」）時，讀程式碼找出選擇器，寫進 `states` 後重新截圖。

## 工具操作（回覆使用者時說明）

- 上方第一排切換頁面，第二排切換同一頁的狀態（只有一個狀態時不顯示）
- 畫面：預設整張截圖都看得到（手機截圖以高度為準）；**滾輪**縮放、**中鍵或右鍵按住**拖曳畫面、「⤢ 符合視窗」還原
- 工具：**▭ 框**／**➜ 箭頭**；類別：🔴 修改／⚫ 刪除／🟢 新增／🔵 標註（上方的類別只決定下一個框；已畫好的框用右側的下拉選單改）；說明可以不填，🔵 標註沒有說明欄（只是替東西編號，給其他說明用 #N 引用）
- 寫說明時點另一個框會插入它的 #編號；點自己正在寫的那個框則照常拖曳
- 🔵 標註：不是要改的地方，用來替畫面上的東西取名，給其他說明引用
- 引用：游標在某個說明欄位裡時，點截圖上另一個標註，會把它的 `#編號` 插到游標位置（要改選別的標註先按 `Esc`）
- 複製時若有「修改／新增」沒寫說明，會先詢問
- 框：拖框身移動、拖四個角調整大小；箭頭：拖兩端調整、拖線身移動
- 右側寫備註；✕ 或 `Delete` 刪除；`Esc` 取消選取
- 參考圖：按「📎 匯入參考圖」、拖進畫面或 `Ctrl+V` 貼上，會出現在「📎 參考圖」頁，也能畫框、用「🔗 對應」連到網站截圖。第一次要按橘色的「⚠️ … 點這裡選資料夾」，選 `.ui-annotate/refs`，圖才會存成檔案讓 AI 讀得到（之後自動存）
- 跨頁搬移：兩頁各畫一個標註（來源頁「刪除」、目標頁「新增」），在任一邊的「🔗 對應」選另一邊，兩邊會自動互相連結；「前往」跳到對應的標註
- 標註自動存在瀏覽器裡

## 注意

- 截圖會用到測試帳密，**不要**把 `config.json` 內容貼到外部服務。
- 地圖類頁面用 swiftshader 跑 WebGL，比較慢，`wait` 給 4–5 秒。
- 會動的畫面（即時遙測、影片）每次截都不一樣，座標以使用者標註當下那張截圖為準。
