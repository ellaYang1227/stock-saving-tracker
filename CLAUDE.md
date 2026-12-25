# 存股小帳本（stock-saving-tracker）

給自己記錄台股、美股存股的手機 PWA。React＋TypeScript＋Vite，後端 Supabase，部署在 Cloudflare Pages。指令、資料夾、部署見 `README.md`。

## 需求來源

- 每張功能卡的規格以 GitHub issue 為準（驗收條件、已確認、待確認）；還沒發布的在 `docs/issue/issue-us-*.md`，開始做之前先發布。決定過的事記在 `docs/issue/batch/stock-app-規格紀錄.md`，新的決定要補一筆並寫日期
- 畫面以「存股小帳本 原型」為準：https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2
- 介面規則在 `docs/design/ui-rules.md`

## 切版

- 用 Frontend Design skill（專案已啟用 `frontend-design` plugin）處理間距、狀態、細節與完成度；**色彩、字型、版面配置不自行發揮**，照原型與 `src/index.css` 的變數
- 要改顏色（包括為了符合 WCAG AA 對比）時，先給 Ella 看前後對照，確認後才改（US-9.3 AC4）
- 手機優先：基準畫面 390×844，另外看 360 寬與桌機 1280 寬（只開發手機版，桌機共用手機版畫面，不另外設計；Ella，2026-12-25）；點擊區域至少 44×44px，輸入框字級至少 16px
- 修改或新增原型時，以現有的版型、樣式、顏色為優先（從現有顏色衍生的深淺不算新增）；需要新增時，先給 Ella 看新舊畫面，確認後才改（2026-12-19）
- 不寫行內樣式；顏色只用 `src/index.css` 的變數
- 原型上發現和規格不一致，或原型、設計規範沒有的畫面、狀態（載入中、失敗、沒有資料）、樣式（例如多一個圖示），先和 Ella 討論，不自己補設計（2026-12-25 補上樣式）

- 有改畫面的 PR 都附「原型／App」並排圖（深色、淺色），由 Ella 看過才合併（2026-12-25）
- 原型、設計規範的文字和圖對不上，或原型自己兩處不一樣時，先問 Ella，不自己選一邊（2026-12-25）
- 自動比對：`e2e/design-match.spec.ts` 量範例頁的共用元件，和原型量出來的基準 `e2e/design/prototype.json` 高度、行高、內距、間距差超過 1px，或字級、圓角、框線、顏色、陰影不同就失敗；沒有自動比對的項目列在測試檔開頭，要看並排圖。新的共用元件原型有畫到時，同一個 PR 同時加進 `e2e/design/measure-prototype.ts` 與 `e2e/design-match.spec.ts`，重跑腳本新增基準；原本就有的基準值不改、不加例外來通過，要改先問 Ella（2026-12-25）

## 共用元件與邏輯

2026-12-25，Ella 確認。目的是不重複做已經有的東西，驗收看 PR 的「沿用／新增」清單與範例頁 `/dev/components`。

- 開發前先找現有的：`src/components/`、`src/lib/`、`src/features/*` 與範例頁。能用就用，差一點就擴充，不另外做一份
- 同樣的畫面或邏輯會用在兩處以上，就做成共用的：元件放 `src/components/`、工具放 `src/lib/`；只有一個功能用的留在 `src/features/<功能>/`。還沒有第二處要用時不預先抽
- 計算和資料存取寫成函式或 hook，不寫在畫面元件裡；計算函式要有單元測試
- 新的共用元件要加進範例頁
- PR 的「變更內容」列出沿用哪些、新增哪些、為什麼不能沿用現有的
- 自動檢查：`npm run lint` 擋頁面與功能裡的原生 `button`、`input`、`select`、`textarea`、`dialog`；`npm run lint:dup` 擋重複與結構相同的程式碼。例外要在程式旁寫原因，不為了通過而放寬設定

## 表單

- React Hook Form＋Zod（2026-12-15 決定）。US-0.4 安裝並建立共用欄位與表單元件，之後的表單都用它（2026-12-18 從 US-1.4 移過來）
- 驗證規則寫成 Zod schema，前端與 Edge Function 共用同一份
- 錯誤訊息顯示在欄位下方，用 `aria-describedby` 和欄位關聯

## 資料庫

- 結構只透過 `supabase/migrations/` 改；新資料表要啟用 RLS、寫 policy，並明確 `grant` 給需要的角色（含 `service_role`）。本機、CI 與正式專案都不會自動授權，漏寫時權限測試會失敗
- 每張新資料表在 `supabase/tests/` 補權限測試
- 已套用的 migration 不回頭改（連註解也不改）；要改就加新的 migration
- `sb_secret_`、service role 金鑰不進 repo、不進前端
- 有 migration 的 PR 由 Ella 看過才合併，合併後由 Ella 執行 `db push --remote`

## 流程

- 每張功能卡一個分支、一個 PR；PR 要通過「lint 與建置」「資料庫權限測試」「驗收測試」「受保護路徑」「審查通過」才能合併（main 有分支保護，管理員也一樣）
- 規格引用照 github-workflow 0.5.1：github-issue〈邊界（任何情況都不可違反）〉。repo 裡的檔案寫完整網址加〈標題〉，例如 `https://github.com/ellaYang1227/stock-saving-tracker/issues/7`〈排程時段〉
- PR 合併後補勾驗收條件與〈測試方式〉、「待驗收」標籤、issue 檔歸檔，照 github-workflow 0.5.1：github-pr-review〈合併後補勾驗收條件〉〈合併後歸檔 issue 檔〉、github-issue〈手動關閉的 issue〉〈補驗收〉
- 會寫入正式 Supabase（`--remote`）、改 GitHub 設定、發 PR 留言等對外動作，先問 Ella。例外：github-issue-loop 照 `.claude/github-issue-loop.md` 自動發審查 comment、重新送審說明與 loop 的回報，不用先問
- 流程 workflow（`required-checks`、`merge-gate`、`human-attention`、`discord-notify`、`board-sync`）引用公開 repo `ellaYang1227/github-workflows` 的 `v1`：這裡只改 `with:` 的設定、觸發時機與權限，內容要到那裡改，每次發版都先問 Ella
- 修改規範、範本、標籤、看板或 workflow 時，要同步寫回 ellayang-claude-toolkit；還沒寫回的在那裡開 issue 追蹤（Ella，2026-12-24）
- 手動做（沒有啟動 github-issue-loop）時，寫程式和測試也由不同的 agent 做：implementer 實作、另一個 tester 判斷、code-reviewer 審查；沒通過就各派新的 agent 再做一次，implementer 直接在目前的工作目錄改。只改文件或規格時不用分派。手動開 PR、貼審查結果、重新送審前都先給 Ella 看（Ella，2026-12-25）
- 不在 commit、PR、留言加 AI 工具署名

## 自動開發

github-issue-loop 在 Ella 的筆電上自動處理「Phase 1 · MVP」的「待處理」issue；設定在 `.claude/github-issue-loop.md`，啟動與停止見 `README.md`〈自動開發〉。規格、實作、測試、審查由不同的 agent 處理（`.claude/agents/`），指揮的工作階段不改程式、不按合併。

- **合併邊界**：審查 ✅、必要檢查全過，而且不符合下面任一條時，由 GitHub 自動合併；符合的新增「待合併」等 Ella 看過（設定在 `.github/workflows/merge-gate.yml`，試跑期間自動合併關閉、一律等 Ella）。Ella 新增「已確認受保護路徑」標籤就是同意合併：倒數 3 分鐘後自動合併，這段時間移除標籤就取消
  - A 改到資料庫：`supabase/migrations/**`、`supabase/functions/**`（合併只部署前端，資料庫要另外 `db push --remote`）
  - B 改到設定與規則：`.github/`、`.claude/`、`CLAUDE.md`、`package.json`、`package-lock.json`、`vite.config.ts`
  - C 改到設計：`src/index.css`，或 issue、PR 有「需設計確認」
  - D issue 或 PR 曾經新增過「需協助」
  - E 新增＋刪除超過 400 行（不算 `**/*.test.*`、`e2e/`、`docs/`）
  - F Epic 的第一張
- **不自己補設計**：原型沒畫到的畫面或狀態、要新顏色或新樣式時標「需設計確認」；規格不清、驗收測試和 issue 對不上時切「需協助」，都寫明要 Ella 決定什麼
- **驗收測試**：放 `e2e/acceptance/`（受保護路徑），由規格 agent 寫、Ella 確認；PR 改到時「受保護路徑」檢查會失敗，Ella 看過後在 PR 右側的「Labels」新增「已確認受保護路徑」標籤（也代表同意合併，見上面的合併邊界）
- 需要 Ella 處理的 issue 與 PR 都在看板的「待人工處理」欄
