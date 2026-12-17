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

- 表單送出中整個停用：欄位與按鈕都不能操作，停用時淡化、不變灰（維持原本顏色），焦點留在送出按鈕；做在共用表單元件，之後的新增、編輯表單都照用（Ella，2026-12-17）

## 技術備註

- 本卡安裝 React Hook Form、Zod，建立共用欄位元件（標籤、錯誤訊息、焦點樣式照 `docs/design/ui-rules.md`）；手續費等驗證規則寫成共用的 Zod schema，之後 Edge Function 也能沿用（2026-12-15 決定，見規格紀錄）
- 送出中停用：欄位用 React Hook Form 的 `isSubmitting` 搭配 `<fieldset disabled>`。送出按鈕若設 `disabled`，瀏覽器會把焦點移走，所以按鈕放在 fieldset 外、改用 `aria-disabled="true"` 並擋掉重複送出，焦點才留得住；淡化用透明度，不換成灰色
- Edge Function 目前以 `npm:zod@4` 載入（只鎖大版本，PR #24）；安裝前端的 Zod 時統一兩邊的版本，並決定共用 schema 放在哪裡（PR #24 審查追蹤事項，2026-12-17）
- 本卡是第一個登入後寫入資料的功能：完成後回頭確認 [#6 US-0.2](https://github.com/ellaYang1227/stock-saving-tracker/issues/6) AC6（T9，見 [#6 驗收紀錄](https://github.com/ellaYang1227/stock-saving-tracker/issues/6#issuecomment-7720940009)），通過就在 GitHub #6 與 `docs/issue/archive/issue-us-0-2.md` 兩邊打勾（PR #32 審查 D1，2026-12-17）
