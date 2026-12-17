// 執行：deno test supabase/functions/scheduler/slots.test.ts
import { type Job, slotDateOf } from './slots.ts'

// [工作, 執行時間（UTC）, 預期的 slot_date（台北）]
const CASES: [Job, string, string][] = [
  ['tw-close', '2026-12-16T06:30:05Z', '2026-12-16'], // Supabase Cron 準時（台北 14:30）
  ['us-close', '2026-12-16T23:00:05Z', '2026-12-17'], // Cron 台北 07:00，UTC 還在前一天
  ['us-retry', '2026-12-16T01:00:05Z', '2026-12-16'],
  ['tw-close', '2026-12-16T07:07:00Z', '2026-12-16'], // 備援在時段當天
  ['us-close', '2026-12-16T23:37:00Z', '2026-12-17'],
  ['tw-close', '2026-12-16T06:29:00Z', '2026-12-15'], // 時段前一分鐘算前一天
  // 2026-12-16～17 實際延遲的備援
  ['us-retry', '2026-12-16T12:51:00Z', '2026-12-16'],
  ['tw-close', '2026-12-16T17:53:00Z', '2026-12-16'], // 台北 12-17 01:53
  ['fx', '2026-12-16T19:37:00Z', '2026-12-16'],
  ['tw-retry', '2026-12-16T20:01:00Z', '2026-12-16'],
  ['fx', '2026-12-31T16:30:00Z', '2026-12-31'], // 台北已是隔年 01-01 00:30
]

for (const [job, runAt, expected] of CASES) {
  Deno.test(`${job} 在 ${runAt} 執行，時段日期是 ${expected}`, () => {
    const actual = slotDateOf(job, new Date(runAt))
    if (actual !== expected) throw new Error(`預期 ${expected}，實際 ${actual}`)
  })
}
