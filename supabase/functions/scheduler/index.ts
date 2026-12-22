// 排程的進入點：Supabase Cron 與 GitHub 備援都呼叫這裡，帶 x-cron-secret
// 各工作的抓取邏輯由 US-8.1 等功能卡實作，目前執行後直接回報成功
import { createClient } from 'npm:@supabase/supabase-js@2'
import { z } from 'npm:zod@4'
import { hasCronSecret, json } from '../_shared/cron-auth.ts'
import { JOBS, type Job, MAX_BACKUP_DELAY_MINUTES, minutesSinceSlot, slotDateOf } from './slots.ts'

const SOURCES = ['supabase', 'github'] as const

const schedulerRequestSchema = z.object({
  job: z.enum(JOBS),
  source: z.enum(SOURCES),
  mode: z.enum(['run', 'backup']).default('run'),
  // 在 GitHub 手動執行時為 true：人決定要補就補，不受延遲門檻限制
  manual: z.boolean().default(false),
})

const HANDLERS: Record<Job, () => Promise<void>> = {
  'tw-close': async () => {},
  'tw-retry': async () => {},
  'us-close': async () => {},
  'us-retry': async () => {},
  fx: async () => {},
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method not allowed' })

  if (!hasCronSecret(req)) return json(401, { error: 'unauthorized' })

  const input: unknown = await req.json().catch(() => null)
  const parsed = schedulerRequestSchema.safeParse(input)
  if (!parsed.success) return json(400, { error: 'invalid job, source or mode' })
  const { job, source, mode, manual } = parsed.data

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })
  // 時段日期和延遲用同一個時間算，跨過時段那一分鐘才不會一個算前一天、一個算當天
  const now = new Date()
  const slotDate = slotDateOf(job, now)

  if (mode === 'backup') {
    const { count, error } = await db
      .from('job_runs')
      .select('id', { count: 'exact', head: true })
      .match({ job, slot_date: slotDate, status: 'success' })
    if (error) return json(500, { status: 'failed', message: error.message })
    if (count) return json(200, { status: 'skipped', job, slotDate })

    // 自動排程延遲太久不補跑也不寫紀錄，回非 200 讓 GitHub 通知 Discord；手動執行照常補跑
    const delay = minutesSinceSlot(job, now)
    if (!manual && delay > MAX_BACKUP_DELAY_MINUTES) {
      const message = `備援比時段晚了 ${Math.floor(delay / 60)} 小時 ${delay % 60} 分，超過 ${MAX_BACKUP_DELAY_MINUTES / 60} 小時不補跑`
      return json(422, { status: 'too-late', job, slotDate, message })
    }
  }

  const { data: run, error: insertError } = await db
    .from('job_runs')
    .insert({ job, source, slot_date: slotDate })
    .select('id')
    .single()
  if (insertError) return json(500, { status: 'failed', message: insertError.message })

  const finish = (status: 'success' | 'failed', message?: string) =>
    db.from('job_runs').update({ status, message, finished_at: new Date().toISOString() }).eq('id', run.id)

  let failure: string | undefined
  try {
    await HANDLERS[job]()
  } catch (e) {
    failure = e instanceof Error ? e.message : String(e)
  }

  // 紀錄沒改成功時也回報失敗，備援才會補跑並通知
  const { error: finishError } = await finish(failure ? 'failed' : 'success', failure)
  const message = failure ?? finishError?.message
  if (message) return json(500, { status: 'failed', job, slotDate, message })
  return json(200, { status: 'success', job, slotDate })
})
