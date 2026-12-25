# stock-saving-tracker

存股小帳本：在手機上記錄台股、美股存股的買賣、股利與資產變化的 PWA，給自己長期存股用。

React＋TypeScript＋Vite 的單頁 App，資料存在 Supabase（Postgres＋RLS，Google 登入），每天定時抓股價與匯率（Supabase Cron 為主、GitHub Actions 備援；抓取邏輯由 US-8.1 等功能卡實作），部署在 Cloudflare Pages。

| | 預覽 | 正式站 |
|---|---|---|
| 站台 | 每個 PR 自動產生，網址在 PR 的 Cloudflare Pages 檢查 | https://stock-saving-tracker.pages.dev |
| 部署分支 | PR 的分支 | `main` |
| 自動檢查 | [GitHub Actions](https://github.com/ellaYang1227/stock-saving-tracker/actions) | 同左 |
| 後端 | 本機 Supabase（Docker），或 `.env.local` 指定的專案 | Supabase 正式專案 |

---

## 目錄

- [快速開始](#快速開始)
- [開發指令](#開發指令)
- [專案結構](#專案結構)
- [推送前檢查](#推送前檢查)
- [測試](#測試)
- [環境變數](#環境變數)
- [CI / CD 與部署](#ci--cd-與部署)
- [核心機制](#核心機制)
- [疑難排解](#疑難排解)
- [技術棧](#技術棧)
- [相關文件](#相關文件)

## 快速開始

### 環境需求

- Node.js 24.15 以上的 24 版（`.nvmrc`、`package.json` 的 `engines`；CI 用 Node 24）
- Docker Desktop：只有要跑本機 Supabase（資料庫、權限測試、排程程式）時需要
- Deno：只有要在本機跑排程程式的單元測試時需要（Supabase CLI 不附 Deno）；不想安裝可以用 `npx deno`，第一次會自動下載

### 安裝與啟動

```bash
### 1. 取得專案與安裝（一次性；請確認每一步成功再往下）
git clone https://github.com/ellaYang1227/stock-saving-tracker.git
cd stock-saving-tracker
npm ci
cp .env.example .env.local   # 填值方式見「環境變數」；不填也能啟動，但不能登入

### 2. 啟動（日常使用）
npm run dev
```

開發伺服器在 http://localhost:5173 ，連的是 `.env.local` 指定的 Supabase 專案。開發模式不啟用 service worker，要測 PWA 用 `npm run preview`。

## 開發指令

### 開發與建置

| 指令 | 用途 |
|---|---|
| `npm run dev` | 開發伺服器（不啟用 service worker） |
| `npm run build` | **推送前必跑**：TypeScript 型別檢查後建置到 `dist/` |
| `npm run preview` | 在本機執行建置結果，測 PWA 安裝與更新提示 |
| `npm run icons` | 改了 `docs/design/` 的圖示後，重新產生 `public/icons/` |

### 程式碼與樣式檢查

| 指令 | 用途 |
|---|---|
| `npm run lint` | **推送前必跑**：ESLint 檢查，有警告也算失敗 |
| `npm run lint:fix` | ESLint 自動修正 |
| `npm run lint:css` | **推送前必跑**：Stylelint 檢查 `src/` 的 CSS |
| `npm run lint:dup` | **推送前必跑**：找重複與結構相同的程式碼（jscpd，設定在 `.jscpd.json`） |
| `npm run lint:css:fix` | Stylelint 自動修正 |

### 測試

| 指令 | 用途 |
|---|---|
| `npm test` | **推送前必跑**：邏輯與元件測試（Vitest，跑一次） |
| `npm run test:watch` | 改程式時讓 Vitest 持續重跑 |
| `npm run test:e2e` | **推送前必跑**（設 `E2E_SKIP_ACCEPTANCE=1`，不跑驗收測試）：畫面與操作測試（Playwright），先建置再用 `vite preview` 跑 390、360、1280 三種寬度，用到範例畫面的驗收測試另外連開發伺服器（port 4175）；`e2e/sheet-form-error.spec.ts`、`e2e/form-focus.spec.ts`、`e2e/design-match.spec.ts` 自己啟動開發伺服器（隨機 port，設 `E2E_SKIP_ACCEPTANCE=1` 時也會）；需要登入、資料庫的測試要先啟動本機 Supabase（`npx supabase start`），沒啟動會失敗。第一次要先 `npx playwright install chromium`；只跑共用的畫面測試，不跑驗收測試與 `e2e/local-supabase.spec.ts`、不需要 Supabase 時，加環境變數 `E2E_SKIP_ACCEPTANCE=1` |
| `node e2e/design/measure-prototype.ts <HTML 路徑> <原型版本>` | 原型改了、或新增要比對的共用元件時才跑：從另存的原型 HTML 重量比對基準 `e2e/design/prototype.json` |

### 本機 Supabase

| 指令 | 用途 |
|---|---|
| `npx supabase start` | 啟動本機 Supabase（第一次要下載映像檔） |
| `npx supabase stop` | 停止本機 Supabase |
| `npx supabase db reset` | 從空的資料庫重新套用全部 migration；新增 migration 後用這個，`start` 不會套用 |
| `npx supabase test db` | **改到 `supabase/` 時推送前必跑**：執行 `supabase/tests/` 的權限測試 |
| `npx supabase migration new <名稱>` | 新增一個 migration 檔 |
| `npx supabase gen types typescript --local --schema public > src/lib/database.types.ts` | 資料表改變後重新產生前端型別（用 Git Bash 執行） |

### 排程程式與正式專案

| 指令 | 用途 |
|---|---|
| `npx supabase functions serve` | 在本機執行排程程式，讀 `supabase/functions/.env` 的 `CRON_SECRET`（自己取一個測試用的值） |
| `npx supabase login`、`npx supabase link` | 登入並連結正式專案，每台電腦做一次 |
| `npx supabase db push --remote` | 把新的 migration 套用到正式專案 |
| `npx supabase functions deploy scheduler --no-verify-jwt` | 部署排程程式到正式專案 |
| `npx supabase functions deploy daily-check --no-verify-jwt` | 部署每日檢查到正式專案 |

## 專案結構

```
stock-saving-tracker/
├── .claude/
│   ├── agents/                   # 自動開發的四個角色：規格、實作、測試、審查（見「自動開發」）
│   ├── github-issue-loop.md      # 自動開發的設定
│   └── settings.json             # 專案啟用的 Claude Code plugin
├── .github/workflows/            # GitHub Actions；流程類的引用共用 workflow（見「CI / CD 與部署」）
├── docs/
│   ├── code-review/              # PR 審查完整版（不進版控）
│   ├── design/                   # 介面規則與 App 圖示原始檔
│   └── issue/                    # 還沒結案的 issue 檔；batch/ 放批次清單與規格紀錄，archive/ 放 GitHub 已結案的
├── e2e/                          # Playwright 測試；acceptance/ 放每張功能卡的驗收測試（檔名帶 issue 編號，自動開發不能改）；design/ 放和原型比對的基準與量法
├── public/icons/                 # 由 npm run icons 產生，請勿手改
├── scripts/                      # 開發用的 Node 腳本
├── src/
│   ├── app/                      # App 進入點、版面、分頁與路由
│   ├── components/               # 跨功能共用的元件
│   ├── features/<功能>/          # 一個功能一個資料夾，放它的畫面、hook 與邏輯
│   ├── lib/                      # 跨功能共用的工具與設定；database.types.ts 由指令產生，請勿手改
│   ├── pages/                    # 還沒歸到功能的頁面
│   ├── index.css                 # Tailwind 進入點與顏色變數
│   ├── main.tsx                  # 把 App 掛到 #root
│   ├── test/                     # Vitest 共用設定；測試檔本身放在被測檔旁邊
│   └── vite-env.d.ts             # Vite 與環境變數的型別
├── supabase/
│   ├── functions/                # Edge Functions，一個資料夾一支
│   ├── migrations/               # 資料庫結構，只透過這裡改
│   ├── tests/                    # pgTAP 權限測試
│   └── config.toml               # 本機 Supabase 與 Edge Function 設定
├── .env.example                  # 環境變數範本（進版控）
├── .env.local                    # 自己的環境變數（不進版控）
├── .gitattributes                # 換行統一用 LF
├── .gitignore
├── .jscpd.json                  # 重複程式碼檢查的設定
├── .nvmrc                        # Node 版本
├── CLAUDE.md                     # 給 Claude Code 的專案規則（設計、表單、資料庫、流程）
├── eslint.config.js              # ESLint 設定
├── index.html                    # Vite 的 HTML 進入點
├── package.json
├── package-lock.json
├── README.md
├── stylelint.config.js           # Stylelint 設定
├── tsconfig.json                 # TypeScript 專案參照
├── tsconfig.app.json             # 瀏覽器端 TypeScript 設定（src/）
├── playwright.config.ts          # Playwright 設定（見「測試」）
├── tsconfig.e2e.json             # Playwright 測試的 TypeScript 設定（e2e/）
├── tsconfig.node.json            # 建置工具 TypeScript 設定（vite.config.ts、vitest.config.ts）
├── vite.config.ts                # Vite、Tailwind、PWA 建置設定
└── vitest.config.ts              # Vitest 設定（沿用 vite.config.ts）
```

`dist/`、`node_modules/`、`supabase/.temp/`、`test-results/`、`playwright-report/` 是產生的檔案，不進版控。

## 推送前檢查

```bash
npm run lint
npm run lint:css
npm run lint:dup
npm run build
npm test
E2E_SKIP_ACCEPTANCE=1 npm run test:e2e   # 用 Git Bash 執行
npx playwright test e2e/acceptance/issue-<編號>.spec.ts   # 只跑已完成與正在做的卡；要登入的先 npx supabase start
npx supabase test db   # 有改 supabase/ 才需要，要先 npx supabase start
```

- 沒有 pre-commit hook，以上都不會自動跑；CI 會跑同樣的檢查，沒過不能合併
- 新增資料表時，在同一個 migration 啟用 RLS、寫 policy，並 `grant` 給需要的角色（含 `service_role`），在 `supabase/tests/` 補測試，測試要用到每個會存取它的角色。本機、CI 和正式專案一樣不會自動授權，漏寫 `grant` 時測試會失敗
- 新增 migration 後跑 `npx supabase db reset`，`start` 不會套用新的 migration
- 改了資料表要重新產生 `src/lib/database.types.ts`

## 測試

| 範圍 | 現況 |
|---|---|
| 資料庫權限（RLS、grant、排程紀錄表） | ✅ pgTAP，`supabase/tests/`，本機與 CI 都跑 |
| 前端元件與邏輯 | ⚠️ Vitest＋Testing Library（jsdom），目前只有共用表單、提示卡；測試檔放在被測檔旁邊，命名 `*.test.ts(x)` |
| 畫面與操作 | ⚠️ Playwright，390×844（基準）、360、1280 三種寬度；目前只有 App 外框與分頁列（跑在建置後的檔案）、底部視窗表單送出失敗時的焦點與紅框、欄位聚焦的外框、共用元件和原型的尺寸與顏色比對（用到範例畫面，跑在開發伺服器），放 `e2e/`。每張功能卡的驗收測試放 `e2e/acceptance/`，檔名帶 issue 編號 |
| 需要登入、資料庫的畫面 | ⚠️ 用 `e2e/localSupabase.ts` 的 `test`：開發伺服器連本機 Supabase（要先 `npx supabase start`），每個測試建立一個已登入的測試使用者，結束後刪除；不是本機的網址會直接失敗，不會連到正式專案。目前有它的自我檢查 `e2e/local-supabase.spec.ts` 與 US-1.4 的驗收測試（功能還沒做，還不會通過） |
| 已完成的功能卡（US-0.1～US-0.4）的驗收測試 | ❌ 沒有補，之後改到時再補 |
| 排程程式（Edge Function） | ⚠️ 時段日期、備援延遲門檻、三處時段一致、每日檢查的通知內容有單元測試（`slots.test.ts`、`slots.consistency.test.ts`、`daily-check/report.test.ts`），CI 的「lint 與建置」會跑，連同 `index.ts` 的型別檢查。本機要跑時執行 `npx deno test --allow-read supabase/functions`；其他在本機用 `functions serve` 以 curl 實測 |

權限測試一個主題一個檔，命名 `<主題>.test.sql`。本機與 CI 的預設權限由 `supabase/migrations/20261214000000_match_hosted_default_privileges.sql` 改成和正式專案一樣（新資料表不自動授權），所以漏寫 `grant` 會在本機與 PR 檢查就失敗，不會等部署後才發現。

## 環境變數

### 前端（`.env.local`）

| 名稱 | 說明 | 必填 |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase 專案網址 | 要登入時必填 |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase 公開金鑰（`sb_publishable_` 開頭） | 要登入時必填 |

值在 Supabase 專案的 Connect 或 Settings → API Keys。`VITE_` 開頭的值會打包進網頁，任何人都看得到，不要放 `sb_secret_` 開頭的機密金鑰。

| 檔案 | 用途 | 進版控 |
|---|---|---|
| `.env.example` | 範本，只有名稱 | 是 |
| `.env.local` | 自己的值 | 否 |
| `supabase/functions/.env` | 本機執行排程程式用的測試密碼 | 否 |

### 排程與通知

| 名稱 | 放在哪裡 | 說明 |
|---|---|---|
| `CRON_SECRET` | GitHub Secrets、Edge Function secrets、Supabase Vault（名稱 `cron_secret`） | 排程密碼，三處的值相同 |
| `project_url` | Supabase Vault | 正式專案網址，Cron 呼叫排程程式時讀取 |
| `DISCORD_WEBHOOK_URL` | GitHub Secrets、Edge Function secrets | GitHub：排程失敗與 PR 狀態通知，沒設時不通知；Edge Function：每日檢查用，沒設時檢查回報失敗 |
| `PROJECT_NAME` | GitHub Actions 變數；Edge Function secrets（選填） | Discord 通知第一行的專案名稱。GitHub 沒設時只寫 repo 名稱；每日檢查讀 Edge Function 那一處，沒設時用「存股小帳本」 |
| `PROJECT_TOKEN` | GitHub Secrets | 標籤變動時同步 GitHub Project（看板）的卡片：classic token，只勾 `project`。沒設時略過，過期時 `board-sync` 會失敗、看板不會自動更新 |
| `MERGE_TOKEN` | GitHub Secrets | 必設，自動合併用：fine-grained token，命名 `MERGE_TOKEN-stock-saving-tracker`，只選這個 repo、不和其他專案共用，權限 Contents、Pull requests、Workflows 讀寫。沒設時照樣自動合併，但不會跑 `main` 的 CI、不會自動關閉 PR 寫的 issue；過期時不會自動合併，PR 會留言「開不了自動合併」，要自己合併並換新的權杖 |

GitHub 的在 repo 的 Settings → Secrets and variables → Actions；Edge Function secrets 在 Supabase 網頁的 Edge Functions → Secrets；Vault 在 SQL Editor 用 `vault.create_secret` 建立。

## CI / CD 與部署

| 工作流程 | 觸發 | 做什麼 | 失敗時 |
|---|---|---|---|
| `ci.yml`「lint 與建置」 | PR、推送到 `main` | ESLint、Stylelint、重複程式碼（jscpd）、型別檢查與建置、Vitest、Playwright（不含 `e2e/acceptance/`、`e2e/local-supabase.spec.ts`；失敗時報告存成 Artifact `playwright-report`）；排程程式（Edge Function）的單元測試與型別檢查（Deno） | 不能合併 |
| `ci.yml`「驗收測試」 | PR、推送到 `main` | 只跑已完成的卡的驗收測試：`e2e/acceptance/issue-<編號>.spec.ts` 對應的 issue 已關閉，或是這個 PR「Closes」的那張（讀 PR 現在的描述，補寫後重跑這個工作就會照新的挑）；還沒做的卡的驗收測試先合併進 `main` 也不會擋別的 PR。挑出的測試用到 `e2e/localSupabase.ts` 時才啟動本機 Supabase，並一起跑 `e2e/local-supabase.spec.ts`（失敗時報告存成 Artifact `acceptance-report`） | 不能合併 |
| `ci.yml`「資料庫權限測試」 | PR、推送到 `main` | 從空的資料庫套用 migration，跑權限測試 | 不能合併 |
| Cloudflare Pages | PR、推送到 `main` | PR 產生預覽網址；`main` 部署正式站 | 不擋合併 |
| `scheduler-backup.yml` | 每天各排程時段後約 37 分鐘（避開整點、半點）、手動 | 檢查排程有沒有成功，沒成功就補跑，仍失敗時通知 Discord；自動排程比時段晚超過 12 小時不補跑，直接通知（手動執行不受限制） | 不影響合併 |
| `required-checks.yml` | PR 的每個事件、PR 上的留言 | 算「受保護路徑」（改到 `e2e/acceptance/`、`.github/workflows/`、已經存在的 migration，或在測試檔新增 `.skip(`、`.only(` 就失敗；說明文字提到的不算）與「審查通過」（有寫入權限的人發的最新審查是 ✅、對到目前的 commit） | 不能合併 |
| `merge-gate.yml` | PR 新增「審核完成」、移除「待確認追蹤」等；`ci`、`required-checks` 跑完時 | 合併閘門：符合〈自動開發〉的合併邊界就新增「待合併」，否則開 GitHub 自動合併；目前自動合併關閉，一律新增「待合併」。新增「已確認受保護路徑」標籤而且審查通過後，留言並通知 Discord，3 分鐘後自動合併，這段時間移除標籤就取消。合併後在 PR 留言並通知 Discord「已自動合併」 | 不影響合併 |
| `human-attention.yml` | issue、PR 新增人工介入標籤 | 留言寫要做什麼、怎樣算處理完；issue 的「需協助」「待驗收」「需設計確認」通知 Discord | 不影響合併 |
| `discord-notify.yml` | PR 新增「審核完成」、手動 | 通知 Discord，第一行標明需不需要人工處理；手動執行會發一則測試通知 | 不影響合併 |
| `board-sync.yml` | issue 開關或標籤變動、`required-checks` 等三個 workflow 執行完、手動 | 把看板卡片移到標籤對應的欄位；在「待人工處理」時寫出原因；在 issue 卡片的「相關 PR」寫出處理它的 PR 與狀態。程式在共用 repo | 不影響合併；換新的 `PROJECT_TOKEN` 後手動跑一次 |

- `required-checks.yml`、`merge-gate.yml`、`human-attention.yml`、`discord-notify.yml`、`board-sync.yml` 引用公開 repo [`ellaYang1227/github-workflows`](https://github.com/ellaYang1227/github-workflows) 的 `v1`：這裡只放觸發時機、權限與設定（`with:`），內容要在那裡改；那裡發新版後自動套用
- `main` 有分支保護：`ci.yml` 的「lint 與建置」「資料庫權限測試」「驗收測試」，與 `required-checks.yml` 的「受保護路徑」「審查通過」沒過不能合併，管理員也一樣；不要求審核人數
- **合併到 `main` 就自動部署正式站，沒有人工確認關卡**
- 合併後分支自動刪除，受保護的分支不刪
- 公開 repo 要在 Settings → Actions 的觸發政策放行 `pull_request_target`、`workflow_run`、`issue_comment`、`issues`、`workflow_dispatch`，沒放行的 workflow 會「Startup failure」；標準內容見 github-workflow 的 `standards.md`〈Actions 觸發政策〉
- 資料庫 migration 與排程程式**不會**自動部署，合併後要自己執行 `db push --remote` 與 `functions deploy`（見「開發指令」）

Cloudflare Pages 的設定：Project name `stock-saving-tracker`（不能改名，Passkey 綁這個網域）、Build command `npm run build`、Build output directory `dist`；環境變數同「前端」表，Production 與 Preview 都要設。

## 核心機制

### 資料權限

每張資料表都開 RLS，使用者只讀寫自己的資料；前端用公開金鑰，靠 RLS 擋。排程程式用 service role 寫入，只在 Edge Function 裡使用。

### 排程

每天定時抓股價、匯率。Supabase Cron 為主，GitHub Actions 備援；時段與規則見 [US-0.3（#7）](https://github.com/ellaYang1227/stock-saving-tracker/issues/7)〈排程時段〉。

| 位置 | 內容 |
|---|---|
| `supabase/functions/scheduler` | 排程進入點，各工作的抓取邏輯在這裡實作；`slots.ts` 是時段與工作名稱 |
| `supabase/functions/daily-check` | 每日檢查：前一天有工作沒成功時通知 Discord，週一發 7 天摘要 |
| `supabase/functions/_shared` | 排程類 Function 共用的密碼驗證 |
| `supabase/migrations/*_create_scheduler.sql` | 執行紀錄表 `job_runs`、Cron 時段（UTC）、90 天清理 |
| `supabase/migrations/*_create_daily_check.sql` | 每日檢查的 Cron（UTC 01:30） |
| `.github/workflows/scheduler-backup.yml` | 備援補跑與失敗通知 |

- 每個工作每天一筆紀錄，當天已經成功的不會重跑
- 手動補跑：Actions → scheduler-backup → Run workflow，選工作（手動執行不受 12 小時門檻限制，時段後多久都會補跑）；勾「測試失敗通知」會故意用錯的密碼，確認 Discord 收得到（不寫入紀錄）

### PWA 更新

service worker 用「提示更新」：有新版時顯示提示，使用者按了才重新整理，填寫中的資料不會被打斷。

- 同時開好幾個視窗時，在其中一個按「更新」，其他視窗有還沒儲存的內容就不重新整理、留著提示；自己按「更新」時有未存內容會先確認（表單用共用的 `Form` 就會自動登記，見 `src/lib/unsavedChanges.ts`）
- **限制：正式站頁面不要延後載入（`React.lazy`）。** 別的視窗更新後，留在舊版的視窗程式還是舊的，但舊版檔案已經從快取和伺服器移除，延後載入的檔案會載入失敗、畫面空白。目前頁面都一起載入，所以不會發生；第一個要延後載入的功能（例如圖表頁）要先補上載入失敗的處理，並開 issue 決定呈現方式（https://github.com/ellaYang1227/stock-saving-tracker/issues/12〈驗收條件〉AC4，Ella 2026-12-22）

### 圖表

ECharts 只從 `src/lib/echarts.ts` 引入用到的圖表類型；新的圖表類型在 `echarts.ts` 註冊。原本打算用到圖表的頁面以 `React.lazy` 延後載入，但這和〈PWA 更新〉的限制衝突：做第一個圖表頁時，先補上載入失敗的處理再延後載入。

### 自動開發

github-issue-loop 在 Ella 的筆電上自動處理「Phase 1 · MVP」的「待處理」issue：領 issue、實作（實作 agent）、跑測試（測試 agent）、開 PR、審查（code-reviewer）、依審查修正。規則與合併邊界見 `CLAUDE.md`〈自動開發〉，設定見 `.claude/github-issue-loop.md`。

- **啟動**：筆電插電、關掉睡眠（或在 Claude 桌面 app 開保持喚醒），在這個專案開 Claude Code，輸入 `/loop 10m /github-workflow:github-issue-loop`。第一次前先確認 github-workflow plugin 是 0.6.0 以上
- **停止**：在那個工作階段說「停止 loop」，或關掉工作階段；做到一半的 issue 會停在原本的狀態，下次啟動時接著做
- **要人處理的事**：看板的「待人工處理」欄，Discord 第一行寫「🙋 需要人工處理」的通知

## 疑難排解

| 症狀 | 原因 | 處理 |
|---|---|---|
| 查詢或寫入資料表回「permission denied for table …」 | 新資料表不會自動授權（本機、CI、正式專案都一樣），migration 沒寫 `grant` | 在 migration 明確 `grant` 給該角色，本機 `db reset` 後再測；已上線的要新增 migration 並 `db push --remote` |
| `npx supabase start` 找不到 postgrest 映像檔 | `supabase/.temp/rest-version` 記錄了正式專案的版本，本機拉不到對應的映像檔 | 暫時把 `supabase/.temp/rest-version` 移到別處再啟動，用完放回 |
| 新的 migration 在本機沒有生效 | `supabase start` 不會套用新的 migration | `npx supabase db reset` |
| 手動觸發 GitHub workflow 回 404 | workflow 檔還不在 `main` | 合併到 `main` 之後才能手動觸發 |
| 正式站重新整理子頁面變成 404 | 根目錄有 `404.html`，Cloudflare Pages 改用它而不是單頁 App 的備援 | 不要在根目錄放 `404.html` |

## 技術棧

| 領域 | 選型 | 備註 |
|---|---|---|
| 介面框架 | React | |
| 型別 | TypeScript | 停在 6.0：typescript-eslint 還不支援 7 |
| 建置 | Vite | |
| 樣式 | Tailwind CSS | 顏色用 `src/index.css` 的變數，取自原型 |
| 路由 | React Router | |
| 伺服器資料 | TanStack Query | 伺服器資料不複製到 `useState` |
| 表單 | React Hook Form＋Zod | US-0.4 起使用；驗證規則前端與 Edge Function 共用 |
| 圖表 | Apache ECharts | 按需引入、延遲載入 |
| PWA | vite-plugin-pwa | 提示更新 |
| 後端與登入 | Supabase | Postgres＋RLS、Google 登入、Edge Functions、Cron、Vault |
| 邏輯與元件測試 | Vitest＋Testing Library | 沿用 Vite 設定，不另外設定 alias |
| 畫面與操作測試 | Playwright | 跑建置後的檔案，和正式站一樣；用到範例畫面（`/dev/components`）的測試跑在開發伺服器 |
| 程式碼檢查 | ESLint | |
| 樣式檢查 | Stylelint | |
| 部署 | Cloudflare Pages | |

版本以 `package.json` 為準。

## 相關文件

| 文件 | 位置 |
|---|---|
| 功能規格（每張功能卡） | GitHub issue（還沒發布的在 `docs/issue/`） |
| 規格紀錄（決定過的事） | `docs/issue/batch/stock-app-規格紀錄.md` |
| 介面規則 | `docs/design/ui-rules.md` |
| 畫面原型 | https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2 |
| 功能清單與進度 | [GitHub Issues](https://github.com/ellaYang1227/stock-saving-tracker/issues) |
| 開發規範（git、PR、前端標準，私人 repo） | https://github.com/ellaYang1227/ellayang-claude-toolkit |

沒有共用測試帳號，用自己的 Google 帳號登入。
