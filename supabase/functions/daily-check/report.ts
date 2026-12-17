// 每日檢查的日期計算與通知內容；不碰資料庫與網路，方便單元測試
import { JOB_NAMES, JOBS_BY_TIME, type Job, SLOT_TIMES } from '../scheduler/slots.ts'

const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000
const WEEK_DAYS = 7

const toDateString = (date: Date) => date.toISOString().slice(0, 10)

// 檢查的日期範圍：前一天（台北），週一另外往回看 7 天
export const checkRangeOf = (now: Date) => {
  const taipeiToday = new Date(now.getTime() + TAIPEI_OFFSET_MS)
  const yesterday = new Date(taipeiToday.getTime() - DAY_MS)
  const isMonday = taipeiToday.getUTCDay() === 1
  const days = isMonday ? WEEK_DAYS : 1
  const dates = Array.from({ length: days }, (_, i) =>
    toDateString(new Date(yesterday.getTime() - (days - 1 - i) * DAY_MS)),
  )
  return { yesterday: toDateString(yesterday), dates, isMonday }
}

// 每個日期有成功紀錄的工作
export type SuccessByDate = Map<string, Set<Job>>

export const missingJobsOf = (date: string, successByDate: SuccessByDate): Job[] =>
  JOBS_BY_TIME.filter((job) => !successByDate.get(date)?.has(job))

const mark = (isSuccess: boolean) => (isSuccess ? '✅' : '❌')

const slotTimeText = (job: Job) => {
  const { hour, minute } = SLOT_TIMES[job]
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

export const dailyReport = (projectName: string, date: string, successByDate: SuccessByDate) => {
  const missing = new Set(missingJobsOf(date, successByDate))
  const lines = JOBS_BY_TIME.map((job) => `- ${JOB_NAMES[job]} ${slotTimeText(job)} ${mark(!missing.has(job))}`)
  return [projectName, `排程每日檢查 ${date}`, ...lines].join('\n')
}

export const weeklyReport = (projectName: string, dates: string[], successByDate: SuccessByDate) => {
  const lines = dates.map((date) => {
    const missing = missingJobsOf(date, successByDate)
    const names = missing.map((job) => JOB_NAMES[job]).join('、')
    return `- ${date.slice(5)} ${mark(missing.length === 0)}${names ? ` ${names}` : ''}`
  })
  return [projectName, `排程每週摘要 ${dates[0]}～${dates[dates.length - 1]}`, ...lines].join('\n')
}

// 要發出的通知：前一天有缺才發每日檢查；週一一律發每週摘要
export const reportsToSend = (projectName: string, now: Date, successByDate: SuccessByDate) => {
  const { yesterday, dates, isMonday } = checkRangeOf(now)
  const reports: string[] = []
  if (missingJobsOf(yesterday, successByDate).length > 0) {
    reports.push(dailyReport(projectName, yesterday, successByDate))
  }
  if (isMonday) reports.push(weeklyReport(projectName, dates, successByDate))
  return reports
}
