# scheduler：讀取請求內容時先確認是物件再取值
> github-issue: https://github.com/ellaYang1227/stock-saving-tracker/issues/18

## 來源
- [PR #17 審查](https://github.com/ellaYang1227/stock-saving-tracker/pull/17) O1（2026-12-15）
- 依據版本：`feat/issue-7-scheduler-ci` `11d8273`

## 現況
- `supabase/functions/scheduler/index.ts:44` 把請求內容用 `as Record<string, unknown>` 轉型後取 `job`、`source`、`mode`
- 專案的審查標準要求外部資料先以 `unknown` 檢查，不用 `as` 硬轉
- 之後各欄位都有 `isOneOf` 檢查，目前不會出錯，屬於寫法一致性

## 建議做法
- 先確認 `input` 是非 null 的物件（且不是陣列）再取欄位，例如寫一個 `isRecord` 型別守衛
- 2026-12-16 實作改用 Zod schema（`safeParse`）：依 2026-12-15「驗證規則寫成 Zod schema」的決定，順便取代 `isOneOf`

## 驗收條件
- [x] AC1 `index.ts` 不再用 `as` 轉型外部輸入
- [x] AC2 送非物件的內容（`null`、陣列、字串）時回 400，行為和現在相同

## 驗收測試
| 編號 | 操作 | 預期 | 對應 |
|---|---|---|---|
| T1 | 本機以正確密碼送 `"abc"`、`[]`、`null` | 都回 400 | AC2 |
| T2 | 送正確的 `{"job":"fx","source":"supabase"}` | 回 200 success | AC1 |
