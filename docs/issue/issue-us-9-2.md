# US-9.2 生物辨識解鎖
> github-issue: 未發布
> 規劃：優先級 Should（S）｜Epic E9 設定與安全｜里程碑 Phase 1 · MVP

## 來源

- 存股 App 原型故事地圖 US-9.2（畫面「生物辨識解鎖」）：https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2
- 內文：github-issue-batch 建立的骨架，開始處理前用 github-issue 補齊

## 功能說明

使用者需要用 Passkey（Face ID／指紋）登入 App，以便保護財務資料。

## 驗收條件

- [ ] AC1 Phase 1 就做：Google 登入後綁定 Passkey（WebAuthn），之後用裝置的 Face ID／指紋登入；採用 Supabase Passkey（Beta）
- [ ] AC2 「每次打開 App 都要 Face ID 解鎖」等原生包裝（Capacitor）上架後再做
