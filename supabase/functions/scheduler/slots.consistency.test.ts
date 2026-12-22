// 執行：deno test --allow-read supabase/functions/scheduler/slots.consistency.test.ts
// 時段寫在三處：slots.ts 的 SLOT_TIMES、supabase/migrations 的 Supabase Cron、.github/workflows/scheduler-backup.yml。
// 這個測試讀另外兩處的檔案，和 SLOT_TIMES 比對，改時段時漏改哪一處會直接失敗
import { JOBS, type Job, SLOT_TIMES } from './slots.ts'

const ROOT = new URL('../../../', import.meta.url)
// 備援排在時段後 37 分鐘（避開 GitHub 最容易延遲的整點、半點）
const BACKUP_OFFSET_MINUTES = 37

// 台北時段換成一天內的 UTC 分鐘數
const slotUtcMinutes = (job: Job) => {
  const { hour, minute } = SLOT_TIMES[job]
  return (((hour - 8) * 60 + minute) % 1440 + 1440) % 1440
}
// 只接受「分 時 * * *」這種每天一次的寫法
const cronMinutes = (cron: string) => {
  const m = cron.match(/^(\d+) (\d+) \* \* \*$/)
  if (!m) throw new Error(`看不懂的排程：${cron}`)
  return Number(m[2]) * 60 + Number(m[1])
}
const fmt = (minutes: number) => `UTC ${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

// 依檔名順序讀全部 migration，同一個排程以最後一次 cron.schedule 為準
const readSupabaseCron = async () => {
  const dir = new URL('supabase/migrations/', ROOT)
  const files = [...Deno.readDirSync(dir)].map((e) => e.name).filter((n) => n.endsWith('.sql')).sort()
  const crons = new Map<string, string>()
  for (const name of files) {
    const sql = (await Deno.readTextFile(new URL(name, dir))).replace(/--.*$/gm, '')
    for (const m of sql.matchAll(/cron\.schedule\(\s*'scheduler-([a-z-]+)'\s*,\s*'([^']+)'/g)) crons.set(m[1], m[2])
  }
  return crons
}

const readBackupWorkflow = async () => {
  const yml = await Deno.readTextFile(new URL('.github/workflows/scheduler-backup.yml', ROOT))
  const schedules = [...yml.matchAll(/^\s*- cron: '([^']+)'/gm)].map((m) => m[1])
  const jobs = new Map([...yml.matchAll(/^\s*'([^']+)'\) JOB=([a-z-]+) ;;/gm)].map((m) => [m[2], m[1]]))
  return { schedules, jobs }
}

Deno.test('Supabase Cron 的時間和 SLOT_TIMES 相同', async () => {
  const crons = await readSupabaseCron()
  for (const job of JOBS) {
    const cron = crons.get(job)
    if (!cron) throw new Error(`migration 裡找不到 scheduler-${job} 的排程`)
    if (cronMinutes(cron) !== slotUtcMinutes(job)) {
      throw new Error(`${job}：migration 是 ${fmt(cronMinutes(cron))}，SLOT_TIMES 是 ${fmt(slotUtcMinutes(job))}`)
    }
  }
})

Deno.test('GitHub 備援排在每個時段後 37 分鐘，排程與工作一一對應', async () => {
  const { schedules, jobs } = await readBackupWorkflow()
  for (const job of JOBS) {
    const cron = jobs.get(job)
    if (!cron) throw new Error(`scheduler-backup.yml 的 case 沒有 ${job}`)
    if (!schedules.includes(cron)) throw new Error(`${job}：case 的 '${cron}' 不在 on.schedule 裡`)
    const expected = (slotUtcMinutes(job) + BACKUP_OFFSET_MINUTES) % 1440
    if (cronMinutes(cron) !== expected) {
      throw new Error(`${job}：scheduler-backup.yml 是 ${fmt(cronMinutes(cron))}，應該是時段後 37 分鐘的 ${fmt(expected)}`)
    }
  }
  if (schedules.length !== JOBS.length) throw new Error(`on.schedule 有 ${schedules.length} 個排程，工作有 ${JOBS.length} 個`)
})
