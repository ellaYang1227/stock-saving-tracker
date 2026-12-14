# US-11.1 自動扣預扣稅
> github-issue: 未發布
> 規劃：優先級 Must（M）｜Epic E11 美股股利稅務｜里程碑 Phase 2

## 來源

- 存股 App 原型故事地圖 US-11.1（畫面「美股股利與稅務」）：https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2
- 內文：github-issue-batch 建立的骨架，開始處理前用 github-issue 補齊

## 功能說明

美股存股族需要系統自動扣掉預扣稅，顯示實際入帳的股息，以便現金流預估準確。

## 驗收條件

- [ ] AC1 預扣稅率為可設定參數，預設 30%，可設定生效日期
- [ ] AC2 可針對個別標的覆寫稅率（例如美債 ETF 的合格利息所得）
- [ ] AC3 股利入帳以發放日的匯率換算台幣
