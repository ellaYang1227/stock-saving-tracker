# github-issue-loop 設定

依據：https://github.com/ellaYang1227/stock-saving-tracker/issues/53〈規則或規格〉。流程寫在 github-workflow 的 github-issue-loop skill，這裡只放存股小帳本的設定。

## 必填

- 起始分支：main
- issue 範圍：--author @me --milestone "Phase 1 · MVP"
- 安裝指令：npm ci
- 測試指令：
  - npm run lint
  - npm run lint:css
  - npm run lint:dup
  - npm run build
  - npm test
  - E2E_SKIP_ACCEPTANCE=1 npm run test:e2e
  - npx playwright test e2e/acceptance/issue-<編號>.spec.ts（只跑這張 issue 的，沒有這個檔案時略過）
- 受保護路徑：
  - e2e/acceptance/
  - 既有：supabase/migrations/
- 實作用的 agent：implementer
- 測試用的 agent：tester

## 選填（沒寫時用右邊的預設）

- 同時處理上限：1
- 修正上限：3
- 逾時：60 分鐘
- 禁止執行的指令：
  - supabase db push --remote
  - supabase functions deploy
  - supabase secrets set
  - 任何帶 --remote 或連正式 Supabase 專案的指令
  - 用 gh api 改 repo 設定（分支保護、自動合併、Secrets、Variables）
- 實作說明：照 CLAUDE.md；需要登入、資料庫的測試連本機 Supabase（npx supabase start），不連正式專案；已套用的 migration 不改（受保護路徑「既有：supabase/migrations/」只擋修改，新增可以，改到 migration 的 PR 另外由合併閘門 A 交給 Ella）
- 實測（審查的待實測項目）：
  - 啟動：npm run dev -- --port 5174 --strictPort
  - 網址：http://localhost:5174
- 測試帳號：不適用（登入功能完成前沒有測試帳號）
- 自動合併：關閉
