# US-0.3 排程框架與 CI
> github-issue: https://github.com/ellaYang1227/stock-saving-tracker/issues/7
> 規劃：優先級 Must（M）｜Epic E0 專案基礎建設｜里程碑 Phase 1 · MVP

## 來源

- 存股 App 原型故事地圖 US-0.3：https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2
- 內文：github-issue-batch 建立的骨架，開始處理前用 github-issue 補齊

## 功能說明

開發者需要建立排程（Supabase Cron＋GitHub Actions 備援）與 PR 自動檢查，以便資料同步有備援、免費專案不會閒置暫停，程式碼品質有把關。

## 驗收條件

- [ ] AC1 建立 Supabase Edge Function 與 Cron 的排程骨架，時間以台北時間設定（台股 14:30／18:00、美股 07:00／09:00、匯率 17:00），抓取邏輯由 US-8.1 等功能卡實作
- [ ] AC2 GitHub Actions 建立備援排程，Supabase 排程未成功時可補跑；同時定期呼叫 Supabase，避免免費專案閒置 7 天被暫停
- [ ] AC3 排程執行結果記錄成功／失敗與時間，失敗時有通知（沿用 Discord webhook）
- [ ] AC4 PR 自動執行型別檢查、lint 與建置，未通過不可合併
- [ ] AC5 金鑰（Supabase service role、行情 API key）存放在 GitHub Secrets 與 Supabase Secrets，不進 repo
