import { randomUUID } from 'node:crypto'
import { expect, type Page } from '@playwright/test'
import type { SupabaseClient } from '@supabase/supabase-js'
import { test } from './localSupabase.ts'

// 檢查 localSupabase.ts 本身：登入、未登入、登出與資料權限都和真的使用者一樣
// 要先啟動本機 Supabase；設 E2E_SKIP_ACCEPTANCE=1 時不跑（playwright.config.ts 的 testIgnore）
test.describe.configure({ timeout: 60_000 })

const openSettings = async (page: Page, devUrl: string) => {
  await page.goto(new URL('/settings', devUrl).href)
  // 開發伺服器第一次開頁面要先整理套件，等久一點
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('設定', { timeout: 30_000 })
}

/** 用 App 自己的 Supabase client（瀏覽器裡的登入狀態）新增帳戶 */
const insertAccount = (page: Page, account: { name: string; user_id?: string }) =>
  page.evaluate(async (row) => {
    const path = '/src/lib/supabase.ts'
    const { supabase } = (await import(path)) as { supabase: SupabaseClient }
    const { error } = await supabase.from('broker_accounts').insert(row)
    return error?.code ?? null
  }, account)

test('沒有用 user 時是未登入，顯示 Google 登入按鈕', async ({ page, devUrl }) => {
  await openSettings(page, devUrl)
  await expect(page.getByRole('button', { name: '使用 Google 帳戶登入' })).toBeVisible()
})

test('用了 user 就是已登入，登出後重新整理仍是未登入', async ({ page, devUrl, user }) => {
  await openSettings(page, devUrl)
  await expect(page.getByText(`已登入：${user.email}`)).toBeVisible()

  await page.getByRole('button', { name: '登出' }).click()
  const signInButton = page.getByRole('button', { name: '使用 Google 帳戶登入' })
  await expect(signInButton).toBeVisible()
  await page.reload()
  await expect(signInButton).toBeVisible()
})

test('測試使用者受 RLS 限制：可以新增自己的帳戶，不能新增別人的', async ({ page, devUrl, user }) => {
  await openSettings(page, devUrl)
  expect(await insertAccount(page, { name: '自我檢查' })).toBeNull()
  // 42501：違反 RLS
  expect(await insertAccount(page, { name: '別人的帳戶', user_id: randomUUID() })).toBe('42501')

  const { data, error } = await user.admin.from('broker_accounts').select('name').eq('user_id', user.id)
  expect(error).toBeNull()
  expect(data).toEqual([{ name: '自我檢查' }])
})
