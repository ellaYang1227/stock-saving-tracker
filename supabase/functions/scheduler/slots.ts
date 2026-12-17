// 各工作的時段（台北時間），對照 docs/issue/issue-us-0-3.md〈排程時段〉
export const JOBS = ['tw-close', 'tw-retry', 'us-close', 'us-retry', 'fx'] as const
export type Job = (typeof JOBS)[number]

const SLOT_TIMES: Record<Job, { hour: number; minute: number }> = {
  'us-close': { hour: 7, minute: 0 },
  'us-retry': { hour: 9, minute: 0 },
  'tw-close': { hour: 14, minute: 30 },
  fx: { hour: 17, minute: 0 },
  'tw-retry': { hour: 18, minute: 0 },
}

// 台灣沒有日光節約時間，固定 UTC+8
const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000

// 這個工作最近一次應該執行的時段落在台北的哪一天。
// GitHub 備援可能延遲好幾個小時，跨過午夜時要算回前一天，不能用執行當下的日期
export const slotDateOf = (job: Job, now: Date): string => {
  const taipei = new Date(now.getTime() + TAIPEI_OFFSET_MS)
  const { hour, minute } = SLOT_TIMES[job]
  const minutesNow = taipei.getUTCHours() * 60 + taipei.getUTCMinutes()
  if (minutesNow < hour * 60 + minute) taipei.setUTCDate(taipei.getUTCDate() - 1)
  return taipei.toISOString().slice(0, 10)
}
