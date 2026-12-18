# US-6.4 通知管道選擇
> github-issue: 未發布
> 規劃：優先級 Could（C）｜Epic E6 通知提醒｜里程碑 Phase 3

## 來源

- 存股小帳本 原型故事地圖 US-6.4（畫面「通知設定」）：https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2
- 內文：github-issue-batch 建立的骨架，開始處理前用 github-issue 補齊

## 功能說明

使用者需要選擇通知管道（App 推播／Email／LINE），以便用我習慣的方式接收。

## 驗收條件

- [ ] AC1 可複選 App 推播、Email、LINE
- [ ] AC2 除權息、入帳、到價等所有通知都依這裡的選擇送出
- [ ] AC3 PWA 推播依瀏覽器支援；iOS 要先加入主畫面才收得到推播，畫面要說明
- [ ] AC4 有「接收通知」總開關，可一次暫停所有通知；各項開關與提醒設定保留，重新開啟後照原設定恢復

## 已確認

- AC3 iOS 要先加入主畫面才收得到推播，畫面要說明，並加進原型畫面（2026-12-15）
