# 驗收測試

每張功能卡的〈驗收測試〉寫成 Playwright 測試放這裡，檔名帶 issue 編號（例如 `issue-12.spec.ts`），測試名稱帶驗收條件編號（AC1、T1）。

這個資料夾是 github-issue-loop 的受保護路徑：由規格 agent 寫、使用者確認，實作 agent 不能改；PR 改到這裡時「受保護路徑」檢查會失敗，要使用者看過後在 PR 右側的「Labels」新增「已確認受保護路徑」標籤。

需要登入或資料庫的測試，改從 `../localSupabase.ts` 引入 `test`（要先 `npx supabase start`）：用 `devUrl` 開頁面；參數有 `user` 時 `page` 已登入一個新的測試使用者，`user.admin` 用來準備與檢查資料，沒有 `user` 時是未登入。
