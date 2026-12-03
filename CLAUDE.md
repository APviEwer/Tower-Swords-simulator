# Tower & Swords 模擬器：交接說明

正式網址由 GitHub Pages 從 `main` 分支直接發布（APviEwer/Tower-Swords-simulator）。
作者：APviEwer。原本在 ChatGPT 開發，2026-12-03 起由 Claude 接手維護。
跟使用者溝通一律用繁體中文。

## 最重要的規則：先預覽，確認後才發佈

1. 所有修改先在工作分支完成，不要直接動 `main`。
2. 用 `tools/qa_crawl.py` 跑桌機版和手機版，五個分頁（01–05）都要點過，確認：
   - 本站檔案沒有 404
   - 沒有新增 JS 錯誤（「已知問題」裡列的那個除外）
3. 把截圖或私人預覽網址給使用者看。
4. 使用者明確說「發佈」之後，才合併並推送到 `main`。推送前一定要先抓最新的 `main`，因為自動同步的 Action 每 6 小時會提交一次。

## 網站結構（正式版實際用到的檔案）

| 檔案／資料夾 | 用途 |
|---|---|
| `index.html` | 入口。依裝置導向手機版或桌機版，`?view=mobile` 或 `?view=desktop` 可以強制指定 |
| `TowerSwords_V2.3_Desktop_Release.html` | **桌機版主程式**（單檔約 3MB，含計算核心與遊戲資料）。檔名寫 V2.3，內容已是 V2.4 |
| `TowerSwords_V2.3_Mobile_Release.html` | **手機版主程式**。兩版是分開的兩個檔案，改功能時通常兩邊都要改 |
| `v24-05.html` | 「05 資料查詢」頁。由主程式用 iframe 載入：`v24-05.html?view=desktop|mobile&v=<版本>` |
| `assets/v24_{desktop,mobile}_05_00..15.js` | 05 頁的內容，切成 16 塊。v24-05.html 會把它們接起來，`JSON.parse` 後用 `document.write` 寫出整頁 |
| `assets/img/` `assets/v2/` `assets/mobile/` `assets/magic-tree/` | 圖示與圖片，由主程式和 05 頁引用 |
| `data/titles.json` | 稱號資料，由主程式 fetch |
| `data/r48-updates.json` `data/traits.json` | **05 頁直接從 raw.githubusercontent.com 的 main 分支讀取**，不能改名或移動 |
| `scripts/sync_r48_updates.py` + `.github/workflows/sync-r48-updates.yml` | 每 6 小時同步 Discord／App Store 更新紀錄到 `data/r48-updates.json`，使用 repo secret `DISCORD_BOT_TOKEN` |
| `.nojekyll` | 讓 GitHub Pages 直接發布靜態檔案 |
| `Tower_Swords_FORMAL_Recovery_index.html`、`staging/index.html` | 舊網址的轉址頁，只會導回 index.html，保留給舊連結用 |
| `tools/qa_crawl.py` | 回歸測試腳本（見下方） |

修改 05 頁內容時：先用 `tools/decode_05.py` 把 16 塊解碼成完整 HTML，修改後再重新切塊，桌機和手機兩份都要處理，並更新主程式裡 iframe 網址的 `v=` 參數，避免使用者讀到快取的舊版。

## 回歸測試

```bash
python3 -m http.server 8801 &     # 在 repo 根目錄執行
python3 tools/qa_crawl.py http://localhost:8801 <標籤>
```
這個腳本會用 iPhone 13 和 1440×900 兩種尺寸依序點 01–05 分頁，每頁都截圖，並把所有請求的結果寫進 `<標籤>.json`。比較修改前後的結果即可。

## 清理紀錄

- 2026-12-03 清理前的完整版本保留在 tag **`backup-before-cleanup-20261203`**。
- 這次移除了沒有任何地方引用的檔案：`assets/official-icons/`、`staging/` 舊版資料、Recovery 舊版單檔（改成轉址頁）、`assets/v2/img_02_6e016d03e403.png`、`assets/mobile/welcome_v2_mobile.webp`，以及過期的 README、RELEASE_QA、RELEASE_SHA256、Discord 公告範本。
- 如果要整個還原：`git revert` 清理的那個 commit；如果只要拿回單一檔案：`git checkout backup-before-cleanup-20261203 -- <路徑>`。

## 已知問題（清理前就存在，尚未處理）

- 桌機版和手機版載入時都有一個 JS 錯誤：`Cannot set properties of null (setting 'oninput')`。
- 手機版底部導覽列上方會顯示多餘的 `\n \n` 文字。
