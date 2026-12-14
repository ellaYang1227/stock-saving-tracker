# US-8.1 每日股價更新
> github-issue: 未發布
> 規劃：優先級 Must（M）｜Epic E8 資料同步｜里程碑 Phase 1 · MVP

## 來源

- 存股 App 原型故事地圖 US-8.1（畫面「首頁總覽」）：https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2
- 內文：github-issue-batch 建立的骨架，開始處理前用 github-issue 補齊

## 功能說明

使用者需要每天收盤後看到更新的股價，以便市值正確。

## 驗收條件

- [ ] AC1 台股於交易日 14:30 抓收盤價，18:00 再補抓一次
- [ ] AC2 美股於台北時間 07:00 抓前一交易日收盤價，09:00 再補抓一次
- [ ] AC3 假日或休市沿用前一個交易日的價格，並顯示資料日期
