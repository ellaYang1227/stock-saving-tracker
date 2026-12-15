// 排程的進入點：Supabase Cron 與 GitHub 備援都呼叫這裡，帶 x-cron-secret
// 各工作的抓取邏輯由 US-8.1 等功能卡實作，目前執行後直接回報成功
import { createClient } from 'npm:@supabase/supabase-js@2'

const JOBS = ['tw-close', 'tw-retry', 'us-close', 'us-retry', 'fx'] as const
const SOURCES = ['supabase', 'github'] as const
type Job = (typeof JOBS)[number]
type Source = (typeof SOURCES)[number]

const HANDLERS: Record<Job, () => Promise<void>> = {
  'tw-close': async () => {},
  'tw-retry': async () => {},
  'us-close': async () => {},
  'us-retry': async () => {},
  fx: async () => {},
}

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

// 逐字比對到最後，回應時間不會透露密碼對了幾個字
function isSameSecret(given: string, expected: string) {
  const a = new TextEncoder().encode(given)
  const b = new TextEncoder().encode(expected)
  let diff = a.length ^ b.length
  for (let i = 0; i < b.length; i++) diff |= (a[i] ?? 0) ^ b[i]
  return diff === 0
}

const taipeiDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date())

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (list as readonly string[]).includes(value)

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method not allowed' })

  const secret = Deno.env.get('CRON_SECRET')
  if (!secret || !isSameSecret(req.headers.get('x-cron-secret') ?? '', secret)) {
    return json(401, { error: 'unauthorized' })
  }

  const input: unknown = await req.json().catch(() => null)
  const { job, source, mode = 'run' } = (input ?? {}) as Record<string, unknown>
  if (!isOneOf(JOBS, job) || !isOneOf<Source>(SOURCES, source) || !isOneOf(['run', 'backup'], mode)) {
    return json(400, { error: 'invalid job, source or mode' })
  }

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })
  const slotDate = taipeiDate()

  if (mode === 'backup') {
    const { count, error } = await db
      .from('job_runs')
      .select('id', { count: 'exact', head: true })
      .match({ job, slot_date: slotDate, status: 'success' })
    if (error) return json(500, { status: 'failed', message: error.message })
    if (count) return json(200, { status: 'skipped', job, slotDate })
  }

  const { data: run, error: insertError } = await db
    .from('job_runs')
    .insert({ job, source, slot_date: slotDate })
    .select('id')
    .single()
  if (insertError) return json(500, { status: 'failed', message: insertError.message })

  try {
    await HANDLERS[job]()
    await db.from('job_runs').update({ status: 'success', finished_at: new Date().toISOString() }).eq('id', run.id)
    return json(200, { status: 'success', job, slotDate })
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    await db.from('job_runs').update({ status: 'failed', message, finished_at: new Date().toISOString() }).eq('id', run.id)
    return json(500, { status: 'failed', job, slotDate, message })
  }
})
