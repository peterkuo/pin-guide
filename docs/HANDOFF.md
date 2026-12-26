# pin-guide 接手紀錄

> 最後更新：2026-12-26（`v003` 依 `docs/REVIEW.md` 完成 Top 3 與關鍵 Bug 修繕）

## 目標與使用情境
- **目標**：解決「拍遠看不清字、拍近不知在哪裡」的遠距勘誤痛點，以及「拆完電箱／路由器線材裝不回去」的防呆需求。
- **裝置定位**：偏行動裝置實戰（單手／雙手觸控、系統相機與 WebRTC），同時完整支援桌機滑鼠拖曳、鍵盤快捷鍵（`?`、`Esc`、`Ctrl/⌘+S`、`Ctrl/⌘+Z`）與免相機示範樣圖。

## 使用者已確認的偏好、專案例外及原因
- 由使用者 2026-12-25 拍板 30 人腦暴 S 級定案並一次授權建置、驗證、`git & gh` 發布及登記 `v001 · Beta`。
- 分享按鈕依 R053 歸類為「成果／協作輸出型」，置於主工具列與輸出預覽視窗。
- 100% 本機處理、零上傳、不依賴雲端辨識或脆弱的自動物件分割。

## 檔案分工、資料保存、版本與快取機制
- 核心檔案：`index.html`、`style.css`、`color-detect.js`（純 RGB→HSL 線色分類）、`storage.js`（IndexedDB＋`localStorage` 備援與 `schemaVersion`）、`card-engine.js`（高解析示範接線面板、3× 微距裁切、1080px PNG 排版輸出引擎）、`app.js`（主狀態機與 Touch Offset Loupe）、`locales.js`（18 語系全鍵覆蓋）。
- 共用模組：`version.js`（`v003`）、`site.js`（SW 雙快取＋GoatCounter `/pin-guide/`）、`download.js`（`Ctrl/⌘+S`）、`versions.js`（歷史版本按需讀取）、`sw.js`（`browser`/`manual` 雙快取隔離）。
- 歷史隔離：`tools/history.mjs` 支援將 `DB_NAME` 重寫為 `archive:pin-guide:<version>:db`，嚴格隔離舊版與新版資料。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/offline.mjs` 產出零外部依賴 `offline.html`，內含完整 `LICENSE` 與同一 `RELEASE`。
- 圖示由自製 `tools/icons.mjs` 演算法產生（無外部素材）；採 MIT License（`© 2026 TaiOne`）。

## 預覽與發布指令
```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
node tools/publish.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/pin-guide`（public，`main` 根目錄部署 Pages）
- 正式網址：`https://peterkuo.github.io/pin-guide/`
- 發布狀態：**已完成正式發布（`v001 · Beta`）**
  - 首次產品提交：`8706d83`（Pages build：`status: "built"`、`https_enforced: true`）
  - 公開清單 `webApps`：已登記為 `app85`（總數 `86`、`data-beta` 標記、18 語系名稱與摘要、雙語 showcase 頁、SVG 卡片、`sitemap.xml`、`offline.html`），`webApps v150`（`945403290b383bb263a2d0ebb388af1c36c2f177`），`verify.mjs` **36/36 PASS**。
  - 本機 `catalog.local`：已登記 `pin-guide 圖釘母子雙鏡`。
  - 備註：`.github/workflows/verify.yml` 因目前 `gh` OAuth token 未含 `workflow` scope 已從本機移除，待日後授權該 scope 可補回 CI。R044 `sitemap-sync` 回報 `pending`（`check-or-dispatch-failed`，本機對 `peterkuo.github.io` 連線逾時），不影響 `pin-guide` 與 `webApps` 推送上線，日後可於 `webApps` 重試補查。
  - 註：`localStorage`／`IndexedDB` 已於首版完測；本機 4417 清單服務當下未啟動，開啟總覽時會自動顯示最新 `catalog.local` 登記。

## 已測項目與結果、實機待測項目
- **`v003` 修繕摘要（依 `docs/REVIEW.md`）**：
  - Top 1：行動觸控端 `#btnCamera` 接通系統原生相機 `#captureInput`（`capture="environment"`）；畫布點選既有圖釘新增 `> 6px` 拖曳防抖門檻，輕點僅選取捲動不改位不洗色；`#btnReplacePhoto`（已有圖釘時）、`#btnClearPins`、`#btnResetChecklist` 改採 4 秒兩段確認防誤觸（R099）。
  - Top 2：移除放大鏡、圖釘清單與 1080px 輸出圖卡中的工程師百分比座標，3 欄輸出擴增備註行數至 3 行；圖釘清單所有按鈕與輸入框全面達標 `44×44px`（R100）；線色膠囊改為點擊展開 11 色一鍵速選小色盤。
  - Top 3：`findPinNear()` 改用貼合圖釘半徑的動態碰撞半徑並新增雙指 Pinch-to-Zoom／縮放列（1×–4×）；手機版（`< 900px`）將工具列置於母圖下方底部拇指區；逆序裝回預設為階段 1（拔除 `1 → N`）且頂部 `#progressBadge` 同步反映當前階段進度。
  - 其他：`#toast` 升級 `popover="manual"` Top Layer（R098）；首屏補上母子雙鏡指令卡迷你示意圖；桌機不支援直接分享／複製圖片時改為誠實提示已下載 PNG；補齊 18 語系新鍵並同步重建 `offline.html`。
- 自動化單元與規範驗證：`node --test tools/verify.mjs` **19/19 PASS**；`stability-lint pin-guide` **0 error(s), 0 warn(s)**；`stability-smoke pin-guide` **5/5 gates PASS**。
- **實機待測**：iPhone Safari / 主畫面獨立視窗頂端清晰度、Android Chrome 後鏡頭 WebRTC 與 `<input capture="environment">` 高解析拍攝、LINE 原生 Web Share 傳送 PNG、正式站線上 HTTPS 首頁實際載入與 GoatCounter 後台入帳確認。

## 已知限制與下一步
- 目前為 `v001 · Beta`；除 `en`、`zh-TW`、`zh-CN`、`ja` 外其餘 14 語系已填妥顯示名稱與 R042 連結，內文先以乾淨英文 fallback 維持零缺鍵，待轉正時精修在地化翻譯。
- 未來可評估加入：母圖引線（可開關細虛線連結編號）、多組案件專案夾、PIN 備註常用快捷片語。
