import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { QueryState } from '@/components/state/QueryState'
import { useBrokerAccounts } from '@/features/accounts/useBrokerAccounts'

// 用正式的 supabase 設定與 TanStack Query 的預設重試，只換掉網址與網路；要在載入 supabase.ts 之前設定
const fetchMock = vi.hoisted(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'http://localhost')
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'test')
  return vi.fn<() => Promise<Response>>()
})

function Accounts() {
  return <QueryState query={useBrokerAccounts('user-1')}>{() => <p>清單</p>}</QueryState>
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('連線中斷時只有一層自動重試：每次 2.5 秒後才斷線，17 秒顯示無法載入', async () => {
  fetchMock.mockImplementation(
    () => new Promise((_, reject) => setTimeout(() => reject(new TypeError('Failed to fetch')), 2500)),
  )
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Accounts />
    </QueryClientProvider>,
  )

  // 送出 4 次 × 2.5 秒，加上中間等待的 1、2、4 秒
  await act(() => vi.advanceTimersByTimeAsync(16_500))
  expect(screen.getByText('載入中…')).toBeInTheDocument()
  await act(() => vi.advanceTimersByTimeAsync(1_000))
  expect(screen.getByText('無法載入資料')).toBeInTheDocument()
  expect(fetchMock).toHaveBeenCalledTimes(4)
})
