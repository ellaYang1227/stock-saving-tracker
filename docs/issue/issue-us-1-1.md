# US-1.1 Google 帳號登入
> github-issue: 未發布
> 規劃：優先級 Must（M）｜Epic E1 帳號與引導｜里程碑 Phase 1 · MVP

## 來源

- 存股小帳本 原型故事地圖 US-1.1（畫面「登入」）：https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2
- #6（US-0.2）實測：Google 登入畫面與通知信顯示 Supabase 的網域，看不懂
- [Login with Google](https://supabase.com/docs/guides/auth/social-login/auth-google)、[Google 登入品牌規範](https://developers.google.com/identity/branding-guidelines)、[OpenID Connect 參考](https://developers.google.com/identity/openid-connect/reference)、[Manage OAuth App Branding](https://support.google.com/cloud/answer/15549049)（2026-12-14 查閱）
- 內文：github-issue-batch 建立的骨架，開始處理前用 github-issue 補齊

## 功能說明

使用者需要用 Google 帳號登入，之後可綁定 Passkey，以便不用另外記一組密碼。

## 驗收條件

- [ ] AC1 只提供 Google 登入，不做 Apple／LINE
- [ ] AC2 Google 登入後可綁定 Passkey，之後用 Passkey 登入（見 US-9.2）
- [ ] AC3 登入按鈕用自訂按鈕（白底＋彩色 G 標誌，符合 Google 品牌規範；高度、圓角與其他主要按鈕一致），登入畫面不再顯示 `<專案代號>.supabase.co`。做法：App 直接向 Google 取得 ID token，再交給 `signInWithIdToken`，要帶 nonce；實測行不通才改用 Google 官方登入元件
- [ ] AC4 在任何頁面登出或登入過期，都清除快取的個人資料（目前只在設定頁監聽）

## 已確認

- 2026-12-14：#6 先維持 `signInWithOAuth`，在這張卡處理登入畫面顯示的網域
- 2026-12-14：用自訂按鈕，白底（取代原本「改用 Google 官方登入元件」的決定）

## 待確認

- **顯示「存股小帳本」**：Google 通過品牌驗證後才對所有人顯示 App 名稱，需要公開的介紹首頁、隱私權說明頁並發布應用程式。要在這張卡做，還是另開一張
- **自訂網域**：品牌驗證沒通過時，是否改用 Supabase 自訂網域（付費方案加購，要有自己的網域）
- **按鈕的字型與內距**：Google 規範是 Google Sans 或 Roboto 字型、左右內距 12px；內距由 US-0.4 改成 12px（ui-rules〈按鈕〉，2026-12-21），符合 Google 規範；待確認只剩字型：目前沿用 App 字型，英文改用 Roboto，或維持現狀並記錄理由（[PR #15 審查](https://github.com/ellaYang1227/stock-saving-tracker/pull/15#issuecomment-7720425270) L1）
- **自訂按鈕的做法**：還沒實測，開始處理時先在電腦與手機主畫面的 App 試通；改用官方元件時會開彈出視窗，也要在手機實測
- **PR 預覽網址**：兩種做法都要在 Google 逐一登記網址，每個預覽網址不同；預覽網址是否保留原本的登入方式
