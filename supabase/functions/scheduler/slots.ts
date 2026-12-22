// 各工作的時段（台北時間），對照 https://github.com/ellaYang1227/stock-saving-tracker/issues/7〈排程時段〉
export const JOBS = ['tw-close', 'tw-retry', 'us-close', 'us-retry', 'fx'] as const
export type Job = (typeof JOBS)[number]

// 改時段時，supabase/migrations 的 Cron 與 .github/workflows/scheduler-backup.yml 也要一起改；
// 三處不一致時 slots.consistency.test.ts 會失敗
export const SLOT_TIMES: Record<Job, { hour: number; minute: number }> = {
  'us-close': { hour: 7, minute: 0 },
  'us-retry': { hour: 9, minute: 0 },
  'tw-close': { hour: 14, minute: 30 },
  fx: { hour: 17, minute: 0 },
  'tw-retry': { hour: 18, minute: 0 },
}

// 通知顯示用的中文名稱
export const JOB_NAMES: Record<Job, string> = {
  'us-close': '美股收盤',
  'us-retry': '美股補抓',
  'tw-close': '台股收盤',
  fx: '匯率',
  'tw-retry': '台股補抓',
}

// 依一天內的時段先後排列
export const JOBS_BY_TIME: Job[] = [...JOBS].sort(
  (a, b) => SLOT_TIMES[a].hour * 60 + SLOT_TIMES[a].minute - (SLOT_TIMES[b].hour * 60 + SLOT_TIMES[b].minute),
)

// 台灣沒有日光節約時間，固定 UTC+8
export const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000

// 這個工作最近一次應該執行的時段落在台北的哪一天。
// GitHub 備援可能延遲好幾個小時，跨過午夜時要算回前一天，不能用執行當下的日期
export const slotDateOf = (job: Job, now: Date): string => {
  const taipei = new Date(now.getTime() + TAIPEI_OFFSET_MS)
  const { hour, minute } = SLOT_TIMES[job]
  const minutesNow = taipei.getUTCHours() * 60 + taipei.getUTCMinutes()
  if (minutesNow < hour * 60 + minute) taipei.setUTCDate(taipei.getUTCDate() - 1)
  return taipei.toISOString().slice(0, 10)
}

// GitHub 備援最晚可以補跑到時段後多久；再晚就可能是排程延遲了大半天，不補跑，改由通知讓人處理（在 GitHub 手動執行可以補跑）
export const MAX_BACKUP_DELAY_MINUTES = 12 * 60

// 現在距離這個工作最近一次時段過了幾分鐘（0 到 1439）。
// 已知限制：備援晚超過 24 小時時，會被算成隔天時段後的分鐘數，前一天那筆不補也不通知，
// 改由隔天早上的每日檢查報缺（GitHub 延遲一整天很少見，Ella 2026-12-22 接受）
export const minutesSinceSlot = (job: Job, now: Date): number => {
  const taipei = new Date(now.getTime() + TAIPEI_OFFSET_MS)
  const { hour, minute } = SLOT_TIMES[job]
  const diff = taipei.getUTCHours() * 60 + taipei.getUTCMinutes() - (hour * 60 + minute)
  return diff < 0 ? diff + 24 * 60 : diff
}
