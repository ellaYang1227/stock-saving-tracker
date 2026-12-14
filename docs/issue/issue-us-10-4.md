# US-10.4 匯差分析
> github-issue: 未發布
> 規劃：優先級 Could（C）｜Epic E10 多幣別與匯率｜里程碑 Phase 3

## 來源

- 存股 App 原型故事地圖 US-10.4（畫面「跨市場資產」）：https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2
- 內文：github-issue-batch 建立的骨架，開始處理前用 github-issue 補齊

## 功能說明

美股投資人需要看匯率變動對報酬的影響，以便分清楚賺的是股價還是匯差。

## 驗收條件

- [ ] AC1 美股持股的台幣報酬拆成價差、匯差、股利
- [ ] AC2 匯差＝以美元計的市值 ×（現在匯率 − 平均買進匯率），並顯示這兩個匯率
- [ ] AC3 與個股頁的報酬拆解一致
