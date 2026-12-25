# pin-guide 專案規則

此為獨立的 GitHub Pages 靜態 Web App「圖釘母子雙鏡指令卡（PinGuide）」。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節，本專案的具體例外與需求寫於下方。

- 使用繁體中文（台灣）溝通；公開 HTML、GitHub About 與 README 以英文為主。
- 每次施工依序閱讀：`AGENTS.md` → `docs/HANDOFF.md` → `docs/KNOWLEDGE.md`（必先讀完第一層與第二層，絕不擅改願景與憲法）。
- 100% 本機離線處理、零上傳、零外部執行期 CDN；每次交付前執行 `node tools/prepare-preview.mjs`、`node --test tools/verify.mjs` 並確認 `offline.html` 同步。
- 版號格式為三位數補零（試作版顯示 `v001 · Beta by TaiOne`）。

## 本專案特有需求與例外

- **產品定位**：S 級溝通／遠距勘誤與拆裝防呆工具。拍 1 張全景母圖，以防胖手指 3× 偏移放大鏡下編號圖釘＋RGB→HSL 自動線色辨識，一鍵輸出 1080px「母圖座標＋3× 微距特寫格」單張 PNG 指令卡（可直接分享/下載傳 LINE），並提供 IndexedDB 持久化的「拆解 1→N／逆序裝回 N→1」打勾清單。
- **分享按鈕位置（R053）**：屬於「成果／協作輸出型」工具，將「輸出指令卡」與分享／下載按鈕直接置於主工具列與輸出預覽視窗。
- **歷史版本隔離（R009）**：`tools/history.mjs` 在封存單檔時同步將 `DB_NAME` 重寫為 `archive:pin-guide:<version>:db`，確保舊版與新版 IndexedDB 與 `localStorage` 嚴格隔離。
- **Beta 試作版範圍**：`v001 · Beta` 已具完整核心流程、`en`/`zh-TW`/`zh-CN`/`ja` 完整文案與其餘 14 語系乾淨 fallback（符合 `verify.mjs` 18 語系全欄位檢查與 `directory-names.json`），待日後轉正時補齊其餘 14 語系在地化精修與多機實機測試。
