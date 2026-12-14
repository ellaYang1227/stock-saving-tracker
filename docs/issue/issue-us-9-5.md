# US-9.5 多語系切換
> github-issue: 未發布
> 規劃：優先級 Should（S）｜Epic E9 設定與安全｜里程碑 Phase 2

## 來源

- 存股 App 原型故事地圖 US-9.5（畫面「語言設定」）：https://claude.ai/artifact/VNgBNpnM6MQ3eJtn7WYZr2
- 內文：github-issue-batch 建立的骨架，開始處理前用 github-issue 補齊

## 功能說明

使用者需要在設定切換 App 語言（繁體中文／English／Bahasa Indonesia，可再擴充），以便和不習慣中文的家人或同事一起使用。

## 驗收條件

- [ ] AC1 設定頁以「語言」清單頁切換（可搜尋），語系數量增加也不影響版面；切換後立即生效
- [ ] AC2 文案以 key 管理，每個語系一份翻譯檔（例如 zh-Hant、en、id），新增語系只需補一份檔案，缺漏的 key 自動退回繁體中文
- [ ] AC3 日期、月份、數字縮寫依語系用 Intl 格式化（例如 12月 → Dec → 12月；萬 → K/M → rb/jt）
- [ ] AC4 複數與變數用參數插入，不拼接字串（例如 {n} shares／{n} 股）
- [ ] AC5 在地用語由各語系自行處理（例如手續費「6 折」→ ×0.6 → 60%），標的名稱依語系顯示；使用者自訂的券商帳戶名稱不翻譯
- [ ] AC6 預設跟隨系統語言，使用者選擇後記住設定
