# US-1.4 券商帳戶與手續費
> github-issue: 未發布
> 規劃：優先級 Must（M）｜Epic E1 帳號與引導｜里程碑 Phase 1 · MVP

## 來源

- 存股小帳本 原型故事地圖 US-1.4（畫面「設定」）：https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2
- 內文：github-issue-batch 建立的骨架，開始處理前用 github-issue 補齊

## 功能說明

使用者需要為每個券商帳戶設定手續費規則（折扣、最低手續費、定期定額費率），以便不同帳戶的交易成本都算得準確。

## 驗收條件

- [ ] AC1 可以新增多個券商帳戶，各自設定整股／零股折扣、整股／零股最低手續費、定期定額每筆手續費
- [ ] AC2 折扣方式可選當下扣或月底退；月底退時先收原價，並顯示月底退還金額
- [ ] AC3 可指定預設帳戶；新增交易時依「帳戶 × 整股／零股 × 下單方式」自動帶入手續費，也可手動修改
- [ ] AC4 修改費率只影響之後的交易，不改寫舊紀錄

## 已確認

- 表單相關的共用元件（送出中停用、欄位錯誤、驗證兩層）改由 US-0.4〈共用畫面狀態與回饋〉建立，本卡直接用（Ella，2026-12-18）；送出中停用與焦點的決定（Ella，2026-12-17、2026-12-18）一併移到 US-0.4

## 技術備註

- 手續費等欄位的驗證規則照 US-0.4 的做法寫成 Zod schema，並列出和資料庫限制的對照
- 本卡是第一個登入後寫入資料的功能：完成後回頭確認 [#6 US-0.2](https://github.com/ellaYang1227/stock-saving-tracker/issues/6) AC6（T9，見 [#6 驗收紀錄](https://github.com/ellaYang1227/stock-saving-tracker/issues/6#issuecomment-7720940009)），通過就在 GitHub #6 與 `docs/issue/archive/issue-us-0-2.md` 兩邊打勾（PR #32 審查 D1，2026-12-17）
