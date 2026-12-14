# US-0.2 Supabase 後端與登入設定
> github-issue: https://github.com/ellaYang1227/stock-saving-tracker/issues/6
> 規劃：優先級 Must（M）｜Epic E0 專案基礎建設｜里程碑 Phase 1 · MVP

## 來源

- 存股 App 原型故事地圖 US-0.2：https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2
- 內文：github-issue-batch 建立的骨架，開始處理前用 github-issue 補齊

## 功能說明

開發者需要建立 Supabase 專案、資料表、RLS 權限與 Google 登入，以便資料只有本人看得到，功能卡可以直接存取資料。

## 驗收條件

- [ ] AC1 建立 Supabase 免費專案，資料表結構以 migration 檔納入 repo 版本控制
- [ ] AC2 建立第一階段資料表（券商帳戶、交易、持股、股利、股價、匯率），欄位可在對應功能卡開發時再擴充
- [ ] AC3 所有使用者資料表啟用 RLS，只能讀寫自己的資料；公開行情資料（股價、匯率）僅允許後端寫入
- [ ] AC4 開啟 Google 登入，回呼網址設為正式站與本機開發網址
- [ ] AC5 supabase-js 版本 ≥ 2.105.0，預留 Passkey（Beta）實驗旗標設定，實際綁定流程由 US-1.1／US-9.2 完成
- [ ] AC6 前端可登入、登出，並以登入者身分讀寫一筆測試資料；未登入時無法讀取任何使用者資料
