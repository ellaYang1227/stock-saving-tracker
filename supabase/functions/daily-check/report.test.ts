// 執行：deno test supabase/functions/daily-check/report.test.ts
import { JOBS, type Job } from '../scheduler/slots.ts'
import { checkRangeOf, reportsToSend, type SuccessByDate } from './report.ts'

const assertEquals = (actual: unknown, expected: unknown) => {
  const a = JSON.stringify(actual)
  const e = JSON.stringify(expected)
  if (a !== e) throw new Error(`預期 ${e}，實際 ${a}`)
}

const allSuccess = (dates: string[], missing: Record<string, Job[]> = {}): SuccessByDate =>
  new Map(dates.map((d) => [d, new Set(JOBS.filter((j) => !missing[d]?.includes(j)))]))

const WEEK = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']

Deno.test('週四 09:30 只檢查前一天', () => {
  assertEquals(checkRangeOf(new Date('2026-12-17T01:30:00Z')), {
    yesterday: '2026-12-16',
    dates: ['2026-12-16'],
    isMonday: false,
  })
})

Deno.test('週一 09:30 檢查前 7 天', () => {
  assertEquals(checkRangeOf(new Date('2026-12-14T01:30:00Z')), { yesterday: '2026-12-13', dates: WEEK, isMonday: true })
})

Deno.test('跨年：台北 1/1 檢查 12/31', () => {
  assertEquals(checkRangeOf(new Date('2027-01-01T01:30:00Z')).yesterday, '2026-12-31')
})

Deno.test('平日前一天全部成功時不通知', () => {
  assertEquals(reportsToSend('存股小帳本', new Date('2026-12-17T01:30:00Z'), allSuccess(['2026-12-16'])), [])
})

Deno.test('前一天缺匯率時，每日檢查條列五項', () => {
  const reports = reportsToSend('存股小帳本', new Date('2026-12-17T01:30:00Z'), allSuccess(['2026-12-16'], { '2026-12-16': ['fx'] }))
  assertEquals(reports, [
    [
      '存股小帳本',
      '排程每日檢查 2026-12-16',
      '- 美股收盤 07:00 ✅',
      '- 美股補抓 09:00 ✅',
      '- 台股收盤 14:30 ✅',
      '- 匯率 17:00 ❌',
      '- 台股補抓 18:00 ✅',
    ].join('\n'),
  ])
})

Deno.test('前一天沒有任何紀錄時五項都是 ❌', () => {
  const [report] = reportsToSend('存股小帳本', new Date('2026-12-17T01:30:00Z'), new Map())
  assertEquals(report.split('\n').filter((l) => l.endsWith('❌')).length, 5)
})

Deno.test('週一全部成功也發每週摘要', () => {
  const reports = reportsToSend('存股小帳本', new Date('2026-12-14T01:30:00Z'), allSuccess(WEEK))
  assertEquals(reports, [
    ['存股小帳本', '排程每週摘要 2026-12-07～2026-12-13', ...WEEK.map((d) => `- ${d.slice(5)} ✅`)].join('\n'),
  ])
})

Deno.test('週一摘要列出缺的工作；前一天齊全時不另發每日檢查', () => {
  const reports = reportsToSend(
    '存股小帳本',
    new Date('2026-12-14T01:30:00Z'),
    allSuccess(WEEK, { '2026-12-09': ['fx', 'tw-retry'] }),
  )
  assertEquals(reports.length, 1)
  assertEquals(reports[0].split('\n')[4], '- 12-09 ❌ 匯率、台股補抓')
})

Deno.test('週一前一天也有缺時，每日檢查和每週摘要都發', () => {
  const reports = reportsToSend('存股小帳本', new Date('2026-12-14T01:30:00Z'), allSuccess(WEEK, { '2026-12-13': ['us-close'] }))
  assertEquals(reports.length, 2)
  assertEquals(reports[0].split('\n')[1], '排程每日檢查 2026-12-13')
  assertEquals(reports[1].split('\n')[8], '- 12-13 ❌ 美股收盤')
})
