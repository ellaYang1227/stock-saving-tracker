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
- 在欄位按 Enter 送出時，焦點一樣移到送出按鈕；送出失敗時移到第一個出錯的欄位；沒有欄位出錯的失敗（網路斷線、伺服器錯誤）焦點留在送出按鈕（Ella，2026-12-18）

## 技術備註

- 本卡安裝 React Hook Form、Zod，建立共用欄位元件（標籤、錯誤訊息、焦點樣式照 `docs/design/ui-rules.md`）；手續費等驗證規則寫成共用的 Zod schema，之後 Edge Function 也能沿用（2026-12-15 決定，見規格紀錄）
- 驗證分兩層：前端用 Zod 擋下並顯示在欄位下方；送出後由資料庫的 check constraint 與 RLS 把關（表單直接用 supabase-js 寫入，不經 Edge Function）。建共用 schema 時列出每條欄位規則與對應的資料庫限制，兩邊要一致：前端較寬鬆時使用者會被資料庫擋下、只看到籠統的錯誤；較嚴格時資料庫接受的值卻送不出去。審查時一併對照。資料庫錯誤依限制名稱對應欄位：check 違規（`23514`）、唯一值違規（`23505`）的錯誤帶有限制名稱，對照表對到的顯示在該欄位下方，對不到的顯示成表單層級的送出失敗；限制名稱從 `error.message` 的 `constraint "<名稱>"` 取出（supabase-js 的錯誤只有 `message`、`details`、`hint`、`code`，沒有獨立欄位）；`details` 含整列資料（含金額），不顯示、不記錄。新 migration 的限制要明確命名（`constraint <表>_<欄位>_<規則>`）；既有限制沿用 Postgres 自動產生的名稱（單一欄位 check 是 `<表>_<欄位>_check`、unique 是 `<表>_<欄位…>_key`），對照表照此填寫，不另開 migration 改名。編輯、刪除被 RLS 的 `using` 擋下時不會回錯誤，只回 0 筆，回傳 0 筆要當成失敗
- 送出中停用：
  - 欄位與送出以外的按鈕（取消、刪除）放在 `<fieldset disabled={isSubmitting}>` 裡，一起停用
  - 只有送出按鈕放在 fieldset 外，但仍在 `<form>` 裡（放到 form 外要加 `form` 屬性）；送出中用 `aria-disabled="true"`，不用 `disabled`（`disabled` 會讓瀏覽器把焦點移走）
  - 焦點：在 `<form onSubmit>` 裡、呼叫 `handleSubmit` 之前，先用 ref 把焦點移到送出按鈕，再讓欄位停用；不要寫在傳給 `handleSubmit` 的回呼裡（那時 `isSubmitting` 已經是 true、欄位已停用，焦點會掉到 body）。在欄位按 Enter 送出時焦點也會留在按鈕上。送出失敗時移到第一個出錯的欄位，沒有欄位出錯時留在送出按鈕（Ella，2026-12-18）
  - 重複送出：同樣在 `<form onSubmit>`、呼叫 `handleSubmit` 之前擋掉，用 ref 記錄送出中，不靠 render 當下拿到的 `isSubmitting`（兩次很快的送出可能都讀到 false）。`await handleSubmit(onValid)(event)` 用 try/finally 包起來，在 finally 清掉 ref，涵蓋驗證失敗、送出失敗與成功，否則前端驗證失敗後就再也送不出去。React Hook Form 的 `handleSubmit` 本身不防重複送出，`aria-disabled` 也擋不掉 Enter、Space 和點擊
  - 淡化：fieldset 與送出按鈕（`aria-disabled:` 樣式）用同樣的透明度，不換成灰色；停用欄位不要再疊上瀏覽器預設的灰色或透明度（iOS Safari 的 `-webkit-text-fill-color`、`opacity`）
  - 實作時實測（390×844、360 寬與 iOS Safari）：在欄位按 Enter 送出後 `document.activeElement` 是送出按鈕；取消按鈕點不到；送出按鈕和欄位一起淡化、不變灰；`<fieldset>` 預設的 `min-inline-size: min-content` 不會在 360 寬撐出水平捲軸；送出失敗後 `document.activeElement` 是第一個出錯的欄位，沒有欄位出錯時是送出按鈕；連按兩次 Enter 只送出一次；資料庫擋下的錯誤顯示在對應欄位下方
- Edge Function 目前以 `npm:zod@4` 載入（只鎖大版本，PR #24）；安裝前端的 Zod 時統一兩邊的版本，並決定共用 schema 放在哪裡（PR #24 審查追蹤事項，2026-12-17）
- 本卡是第一個登入後寫入資料的功能：完成後回頭確認 [#6 US-0.2](https://github.com/ellaYang1227/stock-saving-tracker/issues/6) AC6（T9，見 [#6 驗收紀錄](https://github.com/ellaYang1227/stock-saving-tracker/issues/6#issuecomment-7720940009)），通過就在 GitHub #6 與 `docs/issue/archive/issue-us-0-2.md` 兩邊打勾（PR #32 審查 D1，2026-12-17）
