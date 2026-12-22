// 執行：deno test supabase/functions/scheduler/slots.test.ts
import { type Job, MAX_BACKUP_DELAY_MINUTES, minutesSinceSlot, slotDateOf } from './slots.ts'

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

// [工作, 執行時間（UTC）, 預期距離時段的分鐘數]
const DELAYS: [Job, string, number][] = [
  ['tw-close', '2026-12-16T06:30:00Z', 0], // 準時（台北 14:30）
  ['tw-close', '2026-12-16T07:07:00Z', 37], // 備援平常的時間
  ['tw-close', '2026-12-16T17:53:00Z', 683], // 2026-12-16 實際延遲 11 小時 23 分
  ['tw-close', '2026-12-16T18:29:00Z', 719], // 11 小時 59 分：照常補跑
  ['tw-close', '2026-12-16T18:31:00Z', 721], // 12 小時 1 分：超過門檻
  ['tw-close', '2026-12-17T06:29:00Z', 1439], // 隔天時段前一分鐘
  ['us-close', '2026-12-16T23:37:00Z', 37], // 跨 UTC 日期
]

for (const [job, runAt, expected] of DELAYS) {
  Deno.test(`${job} 在 ${runAt} 執行，距離時段 ${expected} 分`, () => {
    const actual = minutesSinceSlot(job, new Date(runAt))
    if (actual !== expected) throw new Error(`預期 ${expected}，實際 ${actual}`)
  })
}

Deno.test('備援門檻：11 小時 59 分照常補跑，12 小時 1 分不補跑', () => {
  if (minutesSinceSlot('tw-close', new Date('2026-12-16T18:29:00Z')) > MAX_BACKUP_DELAY_MINUTES) throw new Error('11 小時 59 分不該超過門檻')
  if (!(minutesSinceSlot('tw-close', new Date('2026-12-16T18:31:00Z')) > MAX_BACKUP_DELAY_MINUTES)) throw new Error('12 小時 1 分應該超過門檻')
})
