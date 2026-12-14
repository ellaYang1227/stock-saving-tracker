# US-8.2 除權息自動抓取
> github-issue: 未發布
> 規劃：優先級 Must（M）｜Epic E8 資料同步｜里程碑 Phase 1 · MVP

## 來源

- 存股 App 原型故事地圖 US-8.2（畫面「股利月曆」）：https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2
- 內文：github-issue-batch 建立的骨架，開始處理前用 github-issue 補齊

## 功能說明

使用者需要系統自動抓除權息公告，以便股利自動入帳。

## 驗收條件

- [ ] AC1 每日自動抓取除權息公告：除權息日、最後過戶日、每股現金股利與股票股利、發放日
- [ ] AC2 依最後過戶日的持股產生股利預估，發放日轉為已入帳（US-3.1）
- [ ] AC3 自動帶入的紀錄標示「公告自動帶入」，使用者可以修改
- [ ] AC4 公告變更或取消時同步更新
- [ ] AC5 台股股利資料用 FinMind，美股用 Tiingo（見技術選型）
