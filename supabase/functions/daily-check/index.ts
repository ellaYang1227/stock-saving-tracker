// 每日檢查：Supabase Cron 每天台北 09:30 呼叫，帶 x-cron-secret。
// 前一天有工作沒有成功紀錄時通知 Discord；週一另外發過去 7 天的摘要
import { createClient } from 'npm:@supabase/supabase-js@2'
import { hasCronSecret, json } from '../_shared/cron-auth.ts'
import { JOBS, type Job } from '../scheduler/slots.ts'
import { checkRangeOf, reportsToSend, type SuccessByDate } from './report.ts'

const DEFAULT_PROJECT_NAME = '存股小帳本'

const isJob = (value: string): value is Job => (JOBS as readonly string[]).includes(value)

// 失敗時沒有別的通知管道，原因要寫進 Function 的 log 才查得到；不記 webhook 網址
const fail = (message: string) => {
  console.error(`daily-check failed: ${message}`)
  return json(500, { status: 'failed', message })
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method not allowed' })
  if (!hasCronSecret(req)) return json(401, { error: 'unauthorized' })

  const webhook = Deno.env.get('DISCORD_WEBHOOK_URL')
  if (!webhook) return fail('DISCORD_WEBHOOK_URL is not set')

  const now = new Date()
  const { dates } = checkRangeOf(now)
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })
  const { data, error } = await db
    .from('job_runs')
    .select('job, slot_date')
    .eq('status', 'success')
    .gte('slot_date', dates[0])
    .lte('slot_date', dates[dates.length - 1])
  if (error) return fail(`query job_runs: ${error.message}`)

  const successByDate: SuccessByDate = new Map()
  for (const { job, slot_date } of data) {
    if (!isJob(job)) continue
    if (!successByDate.has(slot_date)) successByDate.set(slot_date, new Set())
    successByDate.get(slot_date)!.add(job)
  }

  const projectName = Deno.env.get('PROJECT_NAME') || DEFAULT_PROJECT_NAME
  const reports = reportsToSend(projectName, now, successByDate)
  for (const content of reports) {
    const res = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    })
    if (!res.ok) return fail(`discord responded ${res.status}`)
  }

  return json(200, { status: 'success', dates, sent: reports.length })
})
