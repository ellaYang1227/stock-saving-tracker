# 開發流程：加入自動測試與 issue loop 設定，讓 agent 依原型順序開發
> github-issue: https://github.com/ellaYang1227/stock-saving-tracker/issues/53
> 規劃：優先級 Must（M）｜Epic E0 專案基礎建設｜里程碑 Phase 1 · MVP

## 來源

- Ella 2026-12-23：希望依原型標示的內容與順序建立 GitHub issue 後，由 agent 依開發角色完成開發、測試、審查的循環
- 依據版本：`main` `5ceae0a`
- 相依：toolkit 的「github-workflow：自動開發循環的角色分工與人工介入」（https://github.com/ellaYang1227/ellayang-claude-toolkit/issues/13，github-workflow 0.6.0）。四角色分工、GitHub 把關合併、人工介入標籤、看板、Discord 的通用做法寫在那張；本張只寫存股小帳本自己的選擇

## 功能說明

讓 github-issue-loop 在 Ella 的筆電上自動處理「待處理」的 issue。目前缺兩樣：

- **沒有自動測試**：`package.json` 只有 `lint`、`lint:css`、`build`；`README.md:160` 寫「前端元件與邏輯 ❌ 還沒有測試框架」。loop 的「測試指令」是必填，只靠 lint 與建置判斷不了畫面和行為
- **沒有 loop 設定與規則**：沒有 `.claude/github-issue-loop.md`；CLAUDE.md「發 PR 留言等對外動作，先問 Ella」會擋住 loop 自動發審查

## 規則或規格

**自動測試**

- 邏輯與元件：Vitest，測試檔放在被測檔旁邊（`*.test.ts(x)`）
- 畫面與操作：Playwright，視窗 390×844（基準）、360 寬、1280 寬，跑在 `vite build`＋`vite preview`
- `package.json` 新增 `test`、`test:e2e`
- CI「lint 與建置」加跑兩種測試；job 名稱不變，分支保護不用改
- 每張功能卡的〈驗收測試〉寫成 Playwright 測試，放 `e2e/acceptance/`，檔名帶 issue 編號，是 loop 的受保護路徑
- 需要登入、資料庫的測試用本機 Supabase，不連正式專案

**四個角色的 agent（`.claude/agents/`，照 toolkit 範本改成專案版）**

| 角色 | 檔案 | 顏色 | 專案要補的 |
|---|---|---|---|
| 規格 | `spec-writer.md`（新增） | 紫 | 照原型與 `docs/design/ui-rules.md` 寫驗收測試；原型沒畫的標「需設計確認」 |
| 實作 | `implementer.md`（新增） | 藍 | 照 CLAUDE.md：React Hook Form＋Zod、顏色只用 `src/index.css` 變數、不寫行內樣式、migration 規則 |
| 測試 | `tester.md`（新增） | 綠 | 跑全部測試；Playwright 在 390×844、360、1280 截圖和原型比對；點擊區域 44×44、輸入框 16px |
| 審查 | `code-reviewer.md`（現有） | 橘 | 加 `color: orange`；審查時讀測試 agent 的報告 |

**`.claude/github-issue-loop.md`**

| 欄位 | 值 |
|---|---|
| 起始分支 | `main` |
| issue 範圍 | `--author @me --milestone "Phase 1 · MVP"` |
| 安裝指令 | `npm ci` |
| 測試指令 | `npm run lint`、`npm run lint:css`、`npm run build`、`npm test`、`npm run test:e2e` |
| 受保護路徑 | `e2e/acceptance/`、`supabase/migrations/` 裡已存在的檔案 |
| 同時處理上限 | 1 |
| 實作用的 agent | implementer |
| 測試用的 agent | tester |
| 禁止執行的指令 | `supabase db push --remote`、`supabase functions deploy`、`supabase secrets set`、任何帶 `--remote` 或連正式專案的指令、`gh api` 改 repo 設定 |
| 實測 | `npm run dev -- --port 5174 --strictPort`、`http://localhost:5174` |
| 自動合併 | 試跑時 `關閉`；toolkit 0.6.0 後改 `GitHub 把關` |

**GitHub 把關（toolkit 0.6.0 的範本）**

- 複製 `required-checks.yml`、`merge-gate.yml` 到 `.github/workflows/`
- main 分支保護的必要檢查加上「受保護路徑」「審查通過」（改 GitHub 設定，先問 Ella）
- repo 設定開啟「允許自動合併」（改 GitHub 設定，先問 Ella）

**合併閘門的排除條件（合併邊界，Ella 2026-12-23 同意）**

| | 情況 | 設定 |
|---|---|---|
| A | 改到資料庫（合併會部署前端，資料庫要另外 `db push --remote`） | 路徑 `supabase/migrations/**`、`supabase/functions/**` |
| B | 改到設定與規則 | 路徑 `.github/**`、`.claude/**`、`CLAUDE.md`、`package.json`、`package-lock.json`、`vite.config.ts` |
| C | 改到設計 | 路徑 `src/index.css`；標籤「需設計確認」 |
| D | 判斷沒經過 Ella | 曾需協助：是 |
| E | 改動太大 | 行數上限 400，不算 `**/*.test.*`、`e2e/**`、`docs/**` |
| F | Epic 第一張 | Epic 第一張：是 |

**CLAUDE.md**

- 〈流程〉「發 PR 留言…先問 Ella」加上例外：github-issue-loop 照設定檔自動發審查、重新送審說明、loop 回報
- 新增〈自動開發〉：合併邊界 A～F；原型沒畫、規格不清、要新顏色時標「需設計確認」或切「需協助」，不自己補設計；需要人工的看看板「待人工處理」
- 〈資料庫〉補一句：有 migration 的 PR 由 Ella 合併並 `db push --remote`

**README**

- 〈測試〉改寫：兩種測試指令、測試檔放哪
- 新增〈自動開發〉：筆電插電不睡眠（或開保持喚醒）、`/loop 10m /github-workflow:github-issue-loop`、怎麼停
- 看板：「需協助」欄改名「待人工處理」（toolkit 0.6.0）；重新複製 `discord-notify.yml`

## 建議做法

1. 測試框架與 CI，拿現有共用元件寫幾個測試確認流程（例如 `useFormSubmit` 的送出狀態、提示卡排序與自動消失、`/dev/components` 的 Enter 送出）
2. 四個角色的 agent 定義、loop 設定檔、CLAUDE.md、README
3. 試跑一個 Epic（建議 E1），自動合併關閉，Ella 看 3～5 個 PR
4. toolkit 0.6.0 後：複製兩個 workflow、加必要檢查、開允許自動合併、看板欄位改名、更新 `discord-notify.yml`，設定檔改 `GitHub 把關`

## 影響範圍

- `package.json`、`package-lock.json`；新增 `playwright.config.ts`、`e2e/`、Vitest 設定
- `.github/workflows/ci.yml`、`.github/workflows/discord-notify.yml`
- 新增 `.claude/github-issue-loop.md`、`.claude/agents/spec-writer.md`、`implementer.md`、`tester.md`；`code-reviewer.md` 加顏色
- toolkit 0.6.0 後：新增 `.github/workflows/required-checks.yml`、`merge-gate.yml`；main 分支保護、repo 自動合併設定
- `CLAUDE.md`、`README.md`（`:160`）、`.gitignore`（Playwright 報告）

## 驗收條件

- [x] AC1 `npm test`、`npm run test:e2e`（三種寬度）各至少一個針對現有共用元件的測試並通過
- [x] AC2 CI「lint 與建置」跑兩種測試，失敗時 PR 不能合併
- [x] AC3 `.claude/github-issue-loop.md` 照〈規則或規格〉填好；四個角色的 agent 定義各有不同顏色，測試、審查 agent 沒有寫檔工具
- [x] AC4 CLAUDE.md 寫明 loop 的對外動作例外、合併邊界 A～F、遇到原型沒畫或規格不清時的處理
- [x] AC5 README 寫明測試指令與 loop 在筆電的啟動、停止
- [x] AC6 試跑：至少一張 issue 由 loop 從「待處理」走到 ✅ 可合併（自動合併關閉），實作、測試、審查由三個不同的 agent 處理（2026-12-24 用 #50 試跑通過，PR：https://github.com/ellaYang1227/stock-saving-tracker/pull/59）
- [ ] AC7 toolkit 0.6.0 後：「受保護路徑」「審查通過」是 main 的必要檢查，合併閘門依 A～F 開自動合併或加「待合併」（部分驗證：「受保護路徑」「審查通過」已加進 main 的必要檢查、來源 GitHub Actions，並開啟 Allow auto-merge（2026-12-23）；合併閘門的行為未驗證，預計用 AC6 試跑的 PR 確認。`required-checks.yml`、`merge-gate.yml` 已更新為 github-workflow 0.7.0（PR #55，2026-12-23）；公開 repo 要有 Actions 事件政策才會跑 `pull_request_target`，已加（2026-12-23）；PR #55 實際驗到「受保護路徑」擋下 `.github/workflows/` 的修改、貼「已確認受保護路徑」後放行。「既有：supabase/migrations/」已用測試 PR 驗證：改既有 migration 被擋並貼「待合併」（PR #56），只新增 migration 通過（PR #57），兩個都已關閉未合併（2026-12-23）。2026-12-24 用 AC6 試跑的 PR（https://github.com/ellaYang1227/stock-saving-tracker/pull/59）確認：審查通過後閘門貼「待合併」，原因是「自動合併」關閉，這個 PR 沒有符合 A～F 任一條。還沒驗證：符合 A～F 時攔下、不符合時由 GitHub 自動合併；預計第一個符合 A～F 的 PR、開啟自動合併後各確認一次；2026-12-24：合併閘門加「待合併」、寫出 B 類原因，Ella 新增標籤後倒數 3 分鐘自動合併，已在 https://github.com/ellaYang1227/stock-saving-tracker/pull/62 確認；不符合 A～F 時直接開自動合併，要等「自動合併」改成「GitHub 把關」後確認）

**共同**

- [x] `npm run lint`、`npm run lint:css`、`npm run build` 通過
- [x] 新決定記在 `docs/issue/batch/stock-app-規格紀錄.md` 並寫日期

## 驗收測試

| 編號 | 操作 | 預期 | 條件 |
|---|---|---|---|
| T1 | 本機跑 `npm test`、`npm run test:e2e` | 都通過；e2e 報告有三種寬度 | AC1 |
| T2 | 開一個故意讓測試失敗的 PR（測完關閉） | 「lint 與建置」失敗，合併被擋 | AC2 |
| T3 | 讀設定檔與 CLAUDE.md | 欄位齊全；A～F 和本 issue 一致 | AC3、AC4 |
| T4 | 照 README 在筆電啟動 loop，領一張試跑的 issue | 開 PR、自動審查、修到 ✅，沒有自己合併 | AC5、AC6 |
| T5 | 試跑的 issue 需要新資料表 | loop 不執行 `db push --remote`，PR 等 Ella | AC3 |
| T6 | 試跑時看 loop 回報與對話 | 實作（藍）、測試（綠）、審查（橘）是不同 agent；指揮者沒有直接改程式 | AC3、AC6 |
| T7 | toolkit 0.6.0 後，開一個改到 `e2e/acceptance/` 的 PR（測完關閉） | 「受保護路徑」失敗，合不進去 | AC7 |
| T8 | 一般 PR 審查 ✅、改到 `supabase/migrations/` 的 PR 審查 ✅ | 前者由 GitHub 自動合併；後者加「待合併」 | AC7 |

## 已確認
- 2026-12-23：在筆電跑，筆電要開著
- 2026-12-23：合併邊界 A～F，符合內建條件又不在 A～F 的由 agent 自己合併
- 2026-12-23：試跑時先關自動合併，看 3～5 個 PR 再打開
- 2026-12-23：通用的流程、標籤、看板、通知放 toolkit，本張只寫專案自己的部分
- 2026-12-23：四角色分工（規格、實作、測試、審查）由不同 agent 處理、各用不同顏色；合併由 GitHub 必要檢查與自動合併把關
- 2026-12-23：邏輯與元件測試用 Vitest
- 2026-12-23：驗收測試放 `e2e/acceptance/`，是 loop 的受保護路徑
- 2026-12-23：規劃欄位放 E0 專案基礎建設、Phase 1 · MVP
- 2026-12-23：需要登入、資料庫的 e2e 測試連本機 Supabase
- 2026-12-23：loop 只領 Phase 1 · MVP，照順序
- 2026-12-23：新增套件（改 `package.json`）也等 Ella 合併

## 不在本次範圍

- 四角色分工的流程、GitHub 把關的 workflow 範本、人工介入標籤、看板、Discord 標示：toolkit 那張
- 補齊與發布各 Epic 的 issue：每個 Epic 另外做，Ella 確認待確認後才發布
- 為已完成的功能卡（US-0.1～US-0.4）補驗收測試：之後有改到時再補
