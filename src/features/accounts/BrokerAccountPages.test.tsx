import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/toast/ToastProvider'
import { ToastViewport } from '@/components/toast/ToastViewport'
import { hasUnsavedChanges } from '@/lib/unsavedChanges'
import { BrokerAccountEditPage } from '@/pages/BrokerAccountEditPage'
import { BrokerAccountNewPage } from '@/pages/BrokerAccountNewPage'

// 用真的 supabase-js，只換掉網路：照資料庫實際會回的內容測試
const { request } = vi.hoisted(() => ({
  request: vi.fn<(method: string, body: unknown) => Promise<{ status: number; json: unknown }>>(),
}))

vi.mock('@/lib/supabase', async () => {
  const { createClient } = await import('@supabase/supabase-js')
  const fakeFetch = async (_url: RequestInfo | URL, init?: RequestInit) => {
    const { status, json } = await request(init?.method ?? 'GET', init?.body)
    return new Response(JSON.stringify(json), { status, headers: { 'content-type': 'application/json' } })
  }
  return { supabase: createClient('http://localhost', 'test', { global: { fetch: fakeFetch } }) }
})
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({ isLoading: false, user: { id: 'user-1' } }) }))

const ACCOUNT = {
  id: 'account-1',
  user_id: 'user-1',
  market: 'TW',
  name: '元大證券',
  lot_discount: 6,
  odd_lot_discount: 6,
  lot_min_fee: 20,
  odd_lot_min_fee: 1,
  recurring_fee: 1,
  dividend_remittance_fee: 10,
  rebate_method: 'instant',
  is_default: true,
  transactions: [],
  dividends: [],
}
const SECOND_ACCOUNT = { ...ACCOUNT, id: 'account-2', name: '國泰證券', is_default: false }

/** 讀取一律成功；寫入照 respond 回應 */
function mockDatabase(respond: (method: string) => { status: number; json: unknown }) {
  request.mockImplementation((method) =>
    Promise.resolve(method === 'GET' ? { status: 200, json: [ACCOUNT, SECOND_ACCOUNT] } : respond(method)),
  )
}
const writes = () => request.mock.calls.filter(([method]) => method !== 'GET')

function renderAt(path: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <ToastProvider>
          <Routes>
            <Route path="/settings" element={<p>設定頁</p>} />
            <Route path="/settings/accounts/new" element={<BrokerAccountNewPage />} />
            <Route path="/settings/accounts/:id" element={<BrokerAccountEditPage />} />
          </Routes>
          <ToastViewport />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
const defaultSwitch = () => screen.findByRole('switch', { name: '設為預設帳戶' })
const DEFAULT_HINT = '要更換預設帳戶，請到另一個帳戶開啟'
const nameField = () => screen.findByRole('textbox', { name: /帳戶名稱/ })

beforeEach(() => {
  request.mockReset()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('新增券商帳戶', () => {
  it('連按兩次 Enter 只送出一次', async () => {
    const user = userEvent.setup()
    mockDatabase(() => ({ status: 201, json: { id: 'account-3' } }))
    renderAt('/settings/accounts/new')
    await user.type(await nameField(), '富邦證券{Enter}{Enter}')

    expect(await screen.findByText('設定頁')).toBeInTheDocument()
    expect(writes()).toHaveLength(1)
  })

  it('資料庫擋下同名（23505）時，欄位下方顯示錯誤', async () => {
    const user = userEvent.setup()
    mockDatabase(() => ({
      status: 409,
      json: {
        code: '23505',
        message: 'duplicate key value violates unique constraint "broker_accounts_user_id_name_key"',
      },
    }))
    renderAt('/settings/accounts/new')
    await user.type(await nameField(), '元大證券{Enter}')

    await vi.waitFor(async () => expect(await nameField()).toHaveAccessibleDescription('已經有同名的帳戶'))
    expect(screen.queryByText('無法儲存')).not.toBeInTheDocument()
  })

  it('資料庫的數值限制（23514）也顯示在對應的欄位', async () => {
    const user = userEvent.setup()
    mockDatabase(() => ({
      status: 400,
      json: {
        code: '23514',
        message: 'new row for relation "broker_accounts" violates check constraint "broker_accounts_lot_min_fee_check"',
      },
    }))
    renderAt('/settings/accounts/new')
    await user.type(await nameField(), '富邦證券{Enter}')

    const field = screen.getByRole('textbox', { name: '整股最低手續費（元）' })
    await vi.waitFor(() => expect(field).toHaveAccessibleDescription('不能小於 0'))
  })

  it('填了台股再切到美股，仍算有還沒儲存的內容', async () => {
    const user = userEvent.setup()
    renderAt('/settings/accounts/new')
    await user.type(await nameField(), '富邦證券')
    await user.click(screen.getByRole('button', { name: '美股' }))

    expect(await nameField()).toHaveValue('')
    expect(hasUnsavedChanges()).toBe(true)
  })
})

describe('更換預設帳戶的說明', () => {
  beforeEach(() => mockDatabase(() => ({ status: 200, json: [] })))

  it('目前的預設帳戶：開關下方顯示說明並和開關關聯', async () => {
    renderAt('/settings/accounts/account-1')
    expect(await defaultSwitch()).toHaveAccessibleDescription(DEFAULT_HINT)
  })

  it('非預設帳戶不顯示，打開開關後也不顯示', async () => {
    renderAt('/settings/accounts/account-2')
    await userEvent.setup().click(await defaultSwitch())
    expect(await defaultSwitch()).toBeChecked()
    expect(screen.queryByText(DEFAULT_HINT)).not.toBeInTheDocument()
  })

  it('新增頁的台股、美股都不顯示', async () => {
    renderAt('/settings/accounts/new')
    await defaultSwitch()
    expect(screen.queryByText(DEFAULT_HINT)).not.toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: '美股' }))
    expect(screen.queryByText(DEFAULT_HINT)).not.toBeInTheDocument()
  })
})

describe('編輯券商帳戶', () => {
  it('被 RLS 擋下（沒有錯誤、回 0 筆）時顯示送出失敗，內容保留', async () => {
    const user = userEvent.setup()
    mockDatabase(() => ({ status: 200, json: [] }))
    renderAt('/settings/accounts/account-1')
    const field = await nameField()
    await user.clear(field)
    await user.type(field, '改名')
    await user.click(screen.getByRole('button', { name: '完成' }))

    expect(await screen.findByText('無法儲存')).toBeInTheDocument()
    expect(field).toHaveValue('改名')
    expect(screen.queryByText('設定頁')).not.toBeInTheDocument()
  })

  it('刪除被 RLS 擋下（回 0 筆）時顯示無法刪除，留在編輯頁', async () => {
    const user = userEvent.setup()
    // jsdom 沒有實作 dialog 的開關
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true
    }
    HTMLDialogElement.prototype.close = function () {
      this.open = false
    }
    mockDatabase(() => ({ status: 200, json: [] }))
    renderAt('/settings/accounts/account-2')
    await user.click(await screen.findByRole('button', { name: '刪除這個帳戶' }))
    await user.click(screen.getByRole('button', { name: '刪除' }))

    expect(await screen.findByText('無法刪除帳戶')).toBeInTheDocument()
    expect(await nameField()).toHaveValue('國泰證券')
  })

  it('填到一半時背景重新讀取失敗，表單和內容都還在', async () => {
    const user = userEvent.setup()
    mockDatabase(() => ({ status: 200, json: [] }))
    renderAt('/settings/accounts/account-1')
    const field = await nameField()
    await user.type(field, '二')
    request.mockResolvedValue({ status: 400, json: { code: 'PGRST000', message: '讀取失敗' } })
    window.dispatchEvent(new Event('visibilitychange'))

    await vi.waitFor(() => expect(request.mock.calls.length).toBeGreaterThan(1))
    expect(await nameField()).toHaveValue('元大證券二')
  })
})
