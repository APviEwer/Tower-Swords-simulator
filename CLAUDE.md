# Tower & Swords 模擬器：交接說明

正式網址由 GitHub Pages 從 `main` 分支直接發布（APviEwer/Tower-Swords-simulator）。
作者：APviEwer。原本在 ChatGPT 開發，2026-12-03 起由 Claude 接手維護。
跟使用者溝通一律用繁體中文。

## 最重要的規則：先預覽，確認後才發佈

1. 所有修改先在工作分支完成，不要直接動 `main`。
2. 用 `tools/qa_crawl.py` 跑桌機版和手機版，五個分頁（01–05）都要點過，確認：
   - 本站檔案沒有 404
   - 沒有 JS 錯誤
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
| `assets/img/` `assets/v2/` `assets/mobile/` `assets/magic-tree/` | 圖示與圖片，由主程式和 05 頁引用。桌機魔法樹節點用 `assets/v2/*_160.webp`（顯示只有 49px） |
| `assets/05/` | 05 頁「地牢與首領」的五張插圖（640px WebP，原本以 base64 內嵌在 05 頁裡） |
| `data/titles.json` | 稱號資料，由主程式 fetch |
| `data/r48-updates.json` `data/traits.json` | **05 頁直接從 raw.githubusercontent.com 的 main 分支讀取**，不能改名或移動 |
| `scripts/sync_r48_updates.py` + `.github/workflows/sync-r48-updates.yml` | 每 6 小時同步 Discord／App Store 更新紀錄到 `data/r48-updates.json`，使用 repo secret `DISCORD_BOT_TOKEN` |
| `.nojekyll` | 讓 GitHub Pages 直接發布靜態檔案 |
| `Tower_Swords_FORMAL_Recovery_index.html`、`staging/index.html` | 舊網址的轉址頁，只會導回 index.html，保留給舊連結用 |
| `tools/qa_crawl.py` | 回歸測試腳本（見下方） |
| `tools/decode_05.py`、`tools/encode_05.py` | 05 頁的 16 塊與完整 HTML 互轉 |

修改 05 頁內容時：先用 `tools/decode_05.py` 把 16 塊解碼成完整 HTML，修改後用 `tools/encode_05.py` 重新切塊（沿用原本的切點；未修改時重新切塊會與原檔完全一致），桌機和手機兩份都要處理，並更新主程式裡 iframe 網址的 `v=` 參數。`v24-05.html` 會把同一個 `v=` 加到 16 個分塊檔的網址上，所以只要改 `v=`，瀏覽器就不會混用新舊分塊。

05 頁不要再把大圖用 base64 內嵌進去：放到 `assets/05/`，用相對路徑引用（相對於 `v24-05.html`）。

## 回歸測試

```bash
python3 -m http.server 8801 &     # 在 repo 根目錄執行
python3 tools/qa_crawl.py http://localhost:8801 <標籤>
```
這個腳本會用 iPhone 13 和 1440×900 兩種尺寸依序點 01–05 分頁，每頁都截圖，並把所有請求的結果寫進 `<標籤>.json`。比較修改前後的結果即可。

## 清理紀錄

- 2026-12-03 清理前的完整版本是 commit **`2a7ba0e`**（在 main 歷史裡，一直都找得到）。
- 這次移除了沒有任何地方引用的檔案：`assets/official-icons/`、`staging/` 舊版資料、Recovery 舊版單檔（改成轉址頁）、`assets/v2/img_02_6e016d03e403.png`、`assets/mobile/welcome_v2_mobile.webp`，以及過期的 README、RELEASE_QA、RELEASE_SHA256、Discord 公告範本。
- 如果要整個還原：`git revert` 清理的那個 commit；如果只要拿回單一檔案：`git checkout 2a7ba0e -- <路徑>`。

## 分支政策

- repo 只保留 `main`。工作分支在本機使用，發佈後不要留在 GitHub 上。
- 2026-12-03 已把 ChatGPT 時期的 54 個舊分支完整打包成 `Tower-Swords-branches-backup-20261203.bundle`（使用者自行保存），之後從 GitHub 刪除。其中只有三個分支含有 main 沒有的獨立內容，都沒有上線：
  - `security/v2.3-protection`：程式碼保護（混淆）建置流程
  - `test/optimizer-upper-envelope-20261126`：自動最佳化的數學回歸測試
  - `test/r60-one-click-authorized-save-20261127`：GitHub 授權一鍵儲存後端（沒有部署，05 頁的 `R60_SERVICE_BASE=''`）
- 要從備份找回：`git clone --mirror <bundle檔> restore`，或 `git fetch <bundle檔> 'refs/remotes/origin/<分支>:refs/heads/<分支>'`。
- Claude 環境的 git proxy 不允許推送 tag，也不允許刪除遠端分支，這兩件事要請使用者自己做。

## 修正紀錄

- 2026-12-03：05 頁腳本在已移除的「特性搜尋」元素上綁定事件而拋出錯誤，導致後面約 19KB 的舊程式沒有執行（舊版搜尋框、CSV 匯入匯出、版本選單）。這些控制項在目前介面都是隱藏的，被新版介面取代。修正方式：元素不存在時就跳過綁定。修正後頁面畫面與修正前逐像素相同，錯誤消失。iframe 版本參數改為 `v=20261203d`。
- 2026-12-03：移除主程式中兩個 `</script>` 後面多出的字面 `\n` 文字（手機版底部會顯示 `\n \n`）。

- 2026-12-03 效能 A1：05 頁五張插圖（約 8MB base64）改成 `assets/05/*.webp`（640px，原圖 1254–1448px 但只顯示 69–268px）。05 頁傳輸量（gzip）約 6.2MB → 0.28MB；插圖只在打開「地牢與首領」時才載入（共 385KB）。05 分塊檔網址加上 `?v=`。
- 2026-12-03 效能 A2（只改桌機版）：`v2MobileProgressiveImg` 與魔法樹節點模板的 `loading="eager"` 改成 `lazy`；魔法樹 18 個 512px PNG 圖示改用 160px WebP。桌機首次開啟從 167 個請求／10.6MB 降到 10 個請求／3.2MB（未壓縮），各頁逐像素相同（魔法樹圖示為肉眼無法分辨的縮放差異）。

- 2026-12-04 顯示細節 B（桌機與手機都改）：
  - 03 自動最佳化結果的暴擊／元素／法傷補上 %（04 讀取這些值的程式已改成先去掉 %）。
  - 04「手動與自動」提示依情況顯示三種文字：尚未執行自動、自動 ≥ 手動、自動較低（原文）；en/ko/ja 翻譯已補。
  - 頁面名稱統一為「02 系統養成」（原本有「02 系統效果」「02 養成」「02｜系統效果」三種寫法，翻譯表的 key 一起改）。
  - 新增最後一層 `<style id="claude-b-display">`（包在 `@layer claude-fixes` 裡）：移除 `.stat::after` 模糊光暈、隱藏「驗證傷害上限」（`[data-damage-certificate]`）、手機字體至少 11px（人工製品格與 03 裝備卡片因空間限制為 10–10.5px）。
  - 新增 `<script id="claude-b-display-js">`：手機按「開始自動化」後，結果出來時捲到結果摘要（只由這個按鈕觸發）。

## 樣式修改的做法

舊版累積了大量「更長的選擇器＋!important」互相覆蓋。之後要覆蓋樣式時，請把規則加在 `claude-b-display` 那個 `@layer claude-fixes` 區塊裡：layer 內的 `!important` 會勝過所有未分層的 `!important`，不需要再寫更長的選擇器。

## 已知問題

- 目前沒有。
