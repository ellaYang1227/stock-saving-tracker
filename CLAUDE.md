# 存股小帳本（stock-saving-tracker）

給自己記錄台股、美股存股的手機 PWA。React＋TypeScript＋Vite，後端 Supabase，部署在 Cloudflare Pages。指令、資料夾、部署見 `README.md`。

## 需求來源

- 每張功能卡的規格以 GitHub issue 為準（驗收條件、已確認、待確認）；還沒發布的在 `docs/issue/issue-us-*.md`，開始做之前先發布。決定過的事記在 `docs/issue/batch/stock-app-規格紀錄.md`，新的決定要補一筆並寫日期
- 畫面以「存股小帳本 原型」為準：https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2
- 介面規則在 `docs/design/ui-rules.md`

## 切版

- 用 Frontend Design skill（專案已啟用 `frontend-design` plugin）處理間距、狀態、細節與完成度；**色彩、字型、版面配置不自行發揮**，照原型與 `src/index.css` 的變數
- 要改顏色（包括為了符合 WCAG AA 對比）時，先給 Ella 看前後對照，確認後才改（US-9.3 AC4）
- 手機優先：基準畫面 390×844，另外看 360 寬與桌機 1280 寬；點擊區域至少 44×44px，輸入框字級至少 16px
- 不寫行內樣式；顏色只用 `src/index.css` 的變數
- 原型上發現和規格不一致、或原型沒畫到的狀態（載入中、失敗、沒有資料），先問，不自己補設計

## 表單

- React Hook Form＋Zod（2026-12-15 決定）。US-1.4 安裝並建立共用欄位元件，之後的表單都用它
- 驗證規則寫成 Zod schema，前端與 Edge Function 共用同一份
- 錯誤訊息顯示在欄位下方，用 `aria-describedby` 和欄位關聯

## 資料庫

- 結構只透過 `supabase/migrations/` 改；新資料表要啟用 RLS、寫 policy，並明確 `grant` 給需要的角色（含 `service_role`）。本機、CI 與正式專案都不會自動授權，漏寫時權限測試會失敗
- 每張新資料表在 `supabase/tests/` 補權限測試
- `sb_secret_`、service role 金鑰不進 repo、不進前端

## 流程

- 每張功能卡一個分支、一個 PR；PR 要通過「lint 與建置」「資料庫權限測試」才能合併（main 有分支保護，管理員也一樣）
- 程式與文件引用規格時寫 GitHub issue 連結（例如 `https://github.com/ellaYang1227/stock-saving-tracker/issues/7`〈排程時段〉），不寫 `docs/issue/` 的本機路徑；已套用的 migration 不回頭改
- PR 合併後（屬於合併流程，不另外問）：
  - 在 GitHub issue 與 `docs/issue/` 的 md 兩邊勾選已驗證的驗收條件；還沒驗證的不勾，在該條後面註明原因，以及預計確認的時間或觸發條件
  - 更新 PR 描述的〈測試方式〉：做完的打勾，沒做的在該項後面註明原因，以及預計確認的時間或觸發條件
  - issue 結案時還有沒勾的驗收條件，加上「待驗收」標籤（issue 照樣關閉）
- 之後補勾驗收條件時（常在合併後幾天），GitHub issue 與 md 兩邊一起勾；最後一條勾完就拿掉「待驗收」
- GitHub issue 結案時，把 issue 檔（含 `issue-us-*` 功能卡）移到 `docs/issue/archive/`；還沒結案的留在 `docs/issue/`
- 會寫入正式 Supabase（`--remote`）、改 GitHub 設定、發 PR 留言等對外動作，先問 Ella
- 不在 commit、PR、留言加 AI 工具署名
