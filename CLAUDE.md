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

- 2026-12-04 介面層次與新手引導（桌機與手機，只改介面，不動計算；6 組條件比對 112 項數值完全相同）：
  - 新增 `<style id="claude-ux">`（同一個 `@layer claude-fixes`）與 `<script id="claude-ux-js">`。
  - 公告欄：取消內部捲動，只顯示最新 3 則，按鈕原地展開全部（公告是模擬器本身的更新，不連到 05）。
  - 字級四層：卡片標題 17px、小節 14px 金色、欄位 12px 灰；移除卡片英文小字；每頁主卡金框（01 角色卡、03 手動傷害、03 自動結果），手動暴擊傷害放大。
  - 底部列：上一步在左；重置改為淡色文字放在「下一步」旁；下一步顯示目的地（`#next[data-claude-dest]::after`）。
  - 01 輸入說明、02 人工製品操作提示。（01 新手四步驟條曾上線，2026-12-04 依使用者要求移除，桌機與手機都不顯示。）
  - 桌機左側選單顯示進度小字（`.step[data-claude-status]::after`）。
  - 手機：三個說明按鈕收進語言列的「⋯」（`header.top.claude-tools-open`）；01 去掉框中框。
  - 動到的舊排版程式只有三支：`r15-balance-sync`、`r16-layout-sync`（有 `html.claude-ux` 時不再把 01 卡片拉高對齊側欄）、`r17-final-geometry-correction`（手機頂部保留「⋯」欄與收合狀態）。
  - 新文字自帶四語（zh-Hant/en/ko/ja），在 `tower-language-changed` 事件後重新套用。

- 2026-12-24 05 頁新增「裝備潛能」（桌機與手機）：「遊戲世界」第五個分類（`data-r62-tab="potential"`，分類列改 5 欄）。內容由 `<script id="claude-potential-05-js">` 依 `<html lang>` 產生四語版本，樣式在 `<style id="claude-potential-05">`（表格要設 `min-width:0`，否則會吃到全域 `table{min-width:450px}`）。材料圖示 `assets/05/potential_*.webp`。數值來自遊戲 2.61001 安裝檔的潛能平衡設定。產生方式：`/home/claude/patches/potential_05.py`。iframe 版本參數 `v=20261224a`。

- 2026-12-26 自動最佳化保證最大值（桌機與手機）：使用者手動配裝（普通法傷 462／法傷 397）比自動最佳化（443／412）高 0.16%，原因是既有搜尋是逐步改良、不保證最大。在 r06 之後新增 `<script id="claude-exact-affix-search">`（原始碼 `tools/exact_auto_source.js`）包住 `optimizeMax`：對所有已擁有的主要人工製品 × 套裝配置（自動選的、目前的、對應屬性 9 件）做完整搜尋——每件裝備基本詞條全列舉（特殊詞條最多一個，魔法等級第一行 8/4、其他行 7/3），以（暴擊, 冷卻, 等級）為狀態做動態規劃保留（元素, 法傷）前緣，附加詞條用計數＋公式分配；效果相同的主要人工製品合併、依門檻分類並用上限排除。結果一律經 `betaEvaluateEquipmentEq` 驗算，只在更高時取代。驗證：24 種門檻 × 3 技能與整數規劃（scipy milp）完全一致；人為製造的次佳結果可修回最大值。耗時：桌機約 1 秒，CPU 降速 4 倍約 3.5 秒。ATK 詞條在執行時證明必定劣於同格元素／法傷才排除，否則不處理（維持原結果）。

- 2026-12-26 04 頁配裝差異標示修正（桌機與手機）：原本 `r64-final-ux-script` 用畫面文字比對（手動「8」對自動「8 Lv」、「11」對「11%」），幾乎每格都被標金色，且只標自動欄。新增 `<style id="claude-report-diff-css">`（layer 內把 `.r64-improved-option` 的樣式清掉）與 `<script id="claude-report-diff">`：用 `betaManualEq()` 與 `__r33LastAutoResult.eq` 的實際資料（種類＋數值）做**整體**比較（使用者要求）：每種詞條的全身合計相同就不標；合計不同的詞條，依「同部位同格→同部位→跨部位」一對一配對，配不到的格子才標，標的數量＝最少需要重洗的格數。特性與「未指定」不比較；兩欄都標，樣式為金色底＋左側色條，並在自動欄加四語說明。

- 2026-12-27 03 自動結果新增「吸血鬼傷害」（桌機與手機）：`<style id="claude-vampire-css">`（layer 內）與 `<script id="claude-vampire-js">`（原始碼 `tools/vampire_source.js`），接在 r69 超額暴擊區塊後面。只有自動條件有設吸血鬼、且自動結果確實放了吸血鬼才顯示，以層數堆滿計算：每層 +0.5%，每條上限 100 層，最多算 3 條（×1.5／×2.0／×2.5，是相加不是相乘；使用者 12/27 實測 0／100／200 層＝×1／×1.5／×2.0 證實）。同時有超額暴擊（且最終暴擊 >100%）時，再顯示「超額暴擊＋吸血鬼傷害」＝暴擊傷害×超額倍率×吸血鬼倍率（遊戲 `PlayerInfo::ApplyCritical`：先暴擊、再超額暴擊、最後乘吸血鬼，非暴擊也乘）。自動最佳化的主結果不變。

- 2026-12-29 05 強化成本（桌機與手機）：以 2.61001 逐值驗證，數值與 2.60280 公式相同，但「獨特」「傳說」兩個按鈕原本對調（函式的 `unique=true` 其實是遊戲稀有度 3＝傳說）。只改標籤與結果標題對照（`RAR`），預設仍選傳說；移除「資料說明」文字（使用者要求），參考標示改為「遊戲公式 · 2.61001」。iframe 版本參數 `v=20261229a`。

## 樣式修改的做法

舊版累積了大量「更長的選擇器＋!important」互相覆蓋。之後要覆蓋樣式時，請把規則加在 `@layer claude-fixes` 區塊裡（`claude-b-display` 或 `claude-ux`）：layer 內的 `!important` 會勝過所有未分層的 `!important`，不需要再寫更長的選擇器。注意：layer 內**沒有** `!important` 的規則反而會輸給舊規則，所以這裡每條宣告都要加 `!important`。行內樣式的 `!important`（例如手機頂部由 r17 寫入的）連 layer 也蓋不過，只能改寫那支程式。

## 已知問題

- 切換到其他語言再切回繁中時，01 技能卡的小標籤（最終技能等級等）會留在前一個語言（原本就有，列入 C 類翻譯修正）。
