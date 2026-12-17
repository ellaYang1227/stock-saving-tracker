# 排程備援文件：README 與 US-0.3〈已確認〉仍寫「約 30 分鐘」
> github-issue: https://github.com/ellaYang1227/stock-saving-tracker/issues/25

## 來源

- [PR #23 審查](https://github.com/ellaYang1227/stock-saving-tracker/pull/23#issuecomment-7755604908) D1、D2（2026-12-16）
- 依據版本：`main` `60a4ba4`

## 現況

PR #23 把 GitHub 備援檢查從各時段後約 30 分鐘改成約 37 分鐘（避開整點、半點），同步了 workflow、US-0.3 的排程時段表與規格紀錄，但還有兩處寫舊的時間：

| 位置 | 現在的內容 | 問題 |
|---|---|---|
| `README.md:199` | CI / CD 表：`scheduler-backup.yml` 執行時機「每天各排程時段後約 30 分鐘、手動」 | 和 `.github/workflows/scheduler-backup.yml:9-13` 不一致（D1） |
| `docs/issue/issue-us-0-3.md:84` | 〈已確認〉2026-12-15：「備援在各時段後約 30 分鐘檢查，兼作防止專案暫停」 | 〈已確認〉沒有 2026-12-16 的新決定，和同一份文件的時段表（:22-28）、〈執行與備援〉（:35）前後不一致（D2） |

## 規則或規格

- CLAUDE.md：部署設定改變時 README 要同步
- CLAUDE.md：決定過的事記在規格紀錄並寫日期；新的決定要補一筆（2026-12-16 這筆規格紀錄已在 PR #23 補上）

## 建議做法

- `README.md:199` 改成「每天各排程時段後約 37 分鐘（避開整點、半點）、手動」
- `docs/issue/issue-us-0-3.md`〈已確認〉加 `2026-12-16：` 一段：「備援改到各時段後約 37 分鐘，避開整點、半點（PR #23）」；12-15 那筆保留當歷史，句尾加「（2026-12-16 改為約 37 分鐘）」

## 驗收條件

- [x] AC1 `README.md` 的 CI / CD 表寫約 37 分鐘，和 workflow 一致
- [x] AC2 `docs/issue/issue-us-0-3.md`〈已確認〉有 2026-12-16 改為約 37 分鐘的決定
- [x] AC3 repo 內搜尋「約 30 分鐘」，不再有指備援檢查時間的地方（保留當歷史並已加註的除外）

## 驗收測試

| 編號 | 操作 | 預期 | 對應 |
|---|---|---|---|
| T1 | `git grep -n "約 30 分鐘" -- ':!docs/issue/issue-backup-schedule-docs-sync.md'`（排除本 issue 檔） | 只剩 US-0.3〈已確認〉12-15 那筆，且句尾有改為 37 分鐘的註記 | AC1、AC3 |
| T2 | 看 `docs/issue/issue-us-0-3.md`〈已確認〉 | 有 `2026-12-16：` 一段寫明改為約 37 分鐘 | AC2 |
