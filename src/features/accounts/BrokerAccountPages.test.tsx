import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter, Route, Routes } from 'react-router'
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
const NEW_ACCOUNT = { ...SECOND_ACCOUNT, id: 'account-3', name: '富邦證券' }
const US_ACCOUNT = {
  ...ACCOUNT,
  id: 'account-us',
  market: 'US',
  name: '永豐美股',
  us_account_type: 'sub_brokerage',
  us_fee_rate: 0.25,
  us_min_fee: 15,
  settlement_currency: 'TWD',
  fx_spread: 0.03,
}
const SECOND_US_ACCOUNT = { ...US_ACCOUNT, id: 'account-us-2', name: '國泰美股', is_default: false }

/** 讀取一律成功；寫入照 respond 回應 */
function mockDatabase(respond: (method: string) => { status: number; json: unknown }) {
  request.mockImplementation((method) =>
    Promise.resolve(method === 'GET' ? { status: 200, json: [ACCOUNT, SECOND_ACCOUNT] } : respond(method)),
  )
}
const writes = () => request.mock.calls.filter(([method]) => method !== 'GET')

let queryClient: QueryClient

/** 最後一個網址是目前的頁面，前面的是上一頁 */
function renderAt(...paths: string[]) {
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={paths}>
        <ToastProvider>
          <Link to="/">總覽</Link>
          <Routes>
            <Route path="/" element={<p>總覽頁</p>} />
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
  queryClient = new QueryClient()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('新增券商帳戶', () => {
  it('連按兩次 Enter 只送出一次', async () => {
    const user = userEvent.setup()
    mockDatabase(() => ({ status: 201, json: NEW_ACCOUNT }))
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

describe('儲存途中離開頁面', () => {
  /** 換頁的畫面更新比提示卡晚，等它做完再確認停在哪一頁 */
  const settleNavigation = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)))

  /** 寫入先不回應，呼叫回傳的函式才回應 */
  function holdWrite(response: { status: number; json: unknown }) {
    let release = () => {}
    const held = new Promise<typeof response>((resolve) => {
      release = () => resolve(response)
    })
    request.mockImplementation((method) =>
      method === 'GET' ? Promise.resolve({ status: 200, json: [ACCOUNT, SECOND_ACCOUNT] }) : held,
    )
    return () => release()
  }

  it.each([
    { from: '從設定頁進來', paths: ['/settings', '/settings/accounts/new'] },
    { from: '直接用網址打開', paths: ['/settings/accounts/new'] },
  ])('新增頁（$from）：存好後停在換過去的頁面，提示照常顯示', async ({ paths }) => {
    const user = userEvent.setup()
    const respond = holdWrite({ status: 201, json: NEW_ACCOUNT })
    renderAt(...paths)
    await user.type(await nameField(), '富邦證券{Enter}')
    await vi.waitFor(() => expect(writes()).toHaveLength(1))
    await user.click(screen.getByRole('link', { name: '總覽' }))
    respond()

    expect(await screen.findByText('已新增券商帳戶', { selector: 'b' })).toBeInTheDocument()
    await settleNavigation()
    expect(screen.getByText('總覽頁')).toBeInTheDocument()
  })

  it('編輯頁：存好後停在換過去的頁面，提示照常顯示', async () => {
    const user = userEvent.setup()
    const respond = holdWrite({ status: 200, json: [{ ...ACCOUNT, name: '元大證券二' }] })
    renderAt('/settings', '/settings/accounts/account-1')
    await user.type(await nameField(), '二')
    await user.click(screen.getByRole('button', { name: '完成' }))
    await vi.waitFor(() => expect(writes()).toHaveLength(1))
    await user.click(screen.getByRole('link', { name: '總覽' }))
    respond()

    expect(await screen.findByText('已更新券商帳戶', { selector: 'b' })).toBeInTheDocument()
    await settleNavigation()
    expect(screen.getByText('總覽頁')).toBeInTheDocument()
  })
})

describe('刪除按鈕', () => {
  const USED_NOTE = '這個帳戶已有交易或股利紀錄，無法刪除。'
  const deleteButton = () => screen.queryByRole('button', { name: '刪除這個帳戶' })
  const openWith = async (account: { id: string; transactions: unknown[] }, ...others: unknown[]) => {
    request.mockResolvedValue({ status: 200, json: [account, ...others] })
    renderAt(`/settings/accounts/${account.id}`)
    await nameField()
  }

  it('台股預設帳戶不顯示，也沒有說明', async () => {
    await openWith(ACCOUNT, SECOND_ACCOUNT)
    expect(deleteButton()).not.toBeInTheDocument()
    expect(screen.queryByText(/刪除/)).not.toBeInTheDocument()
  })

  it('台股非預設帳戶顯示；打開預設開關、還沒按「完成」時仍然顯示', async () => {
    await openWith(SECOND_ACCOUNT, ACCOUNT)
    expect(deleteButton()).toBeInTheDocument()
    await userEvent.setup().click(await defaultSwitch())
    expect(await defaultSwitch()).toBeChecked()
    expect(deleteButton()).toBeInTheDocument()
  })

  it('有紀錄的預設帳戶照舊顯示說明', async () => {
    await openWith({ ...ACCOUNT, transactions: [{ id: 'transaction-1' }] }, SECOND_ACCOUNT)
    expect(deleteButton()).not.toBeInTheDocument()
    expect(screen.getByText(USED_NOTE)).toBeInTheDocument()
  })

  it('只剩一個美股帳戶時，是預設也顯示；有台股帳戶也一樣', async () => {
    await openWith(US_ACCOUNT, ACCOUNT, SECOND_ACCOUNT)
    expect(await defaultSwitch()).toBeChecked()
    expect(deleteButton()).toBeInTheDocument()
  })

  it('還有其他美股帳戶時，美股預設帳戶不顯示，也沒有說明', async () => {
    await openWith(US_ACCOUNT, SECOND_US_ACCOUNT)
    expect(await defaultSwitch()).toHaveAccessibleDescription(DEFAULT_HINT)
    expect(deleteButton()).not.toBeInTheDocument()
    expect(screen.queryByText(/刪除/)).not.toBeInTheDocument()
  })
})

describe('編輯券商帳戶', () => {
  const done = () => screen.getByRole('button', { name: '完成' })
  const rename = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    await user.clear(await nameField())
    await user.type(await nameField(), name)
  }

  it('只送出改過的欄位；編輯途中別的裝置換了預設，也不會送出預設', async () => {
    const user = userEvent.setup()
    const saved = { ...ACCOUNT, name: '富邦證券', is_default: false }
    mockDatabase(() => ({ status: 200, json: [saved] }))
    renderAt('/settings', '/settings/accounts/account-1')
    await rename(user, '富邦證券')

    // 回到這個分頁時重新讀取：預設已經換成第二個
    request.mockImplementation((method) =>
      Promise.resolve({
        status: 200,
        json: method === 'GET' ? [{ ...ACCOUNT, is_default: false }, { ...SECOND_ACCOUNT, is_default: true }] : [saved],
      }),
    )
    window.dispatchEvent(new Event('visibilitychange'))
    await vi.waitFor(async () => expect(await defaultSwitch()).not.toHaveAccessibleDescription())
    await user.click(done())

    expect(await screen.findByText('設定頁')).toBeInTheDocument()
    expect(writes()).toEqual([['PATCH', JSON.stringify({ name: '富邦證券' })]])
  })

  it('沒改任何欄位時不寫入，一樣回設定頁並顯示已更新', async () => {
    const user = userEvent.setup()
    mockDatabase(() => ({ status: 500, json: {} }))
    renderAt('/settings', '/settings/accounts/account-1')
    await nameField()
    await user.click(done())

    expect(await screen.findByText('設定頁')).toBeInTheDocument()
    expect(await screen.findByText('已更新券商帳戶', { selector: 'b' })).toBeInTheDocument()
    expect(writes()).toHaveLength(0)
  })

  it('沒改任何欄位、但帳戶已在別的裝置刪除時，顯示送出失敗', async () => {
    const user = userEvent.setup()
    mockDatabase(() => ({ status: 200, json: [] }))
    renderAt('/settings', '/settings/accounts/account-1')
    await nameField()
    request.mockResolvedValue({ status: 200, json: [] })
    await user.click(done())

    expect(await screen.findByText('無法儲存')).toBeInTheDocument()
    expect(screen.queryByText('已更新券商帳戶')).not.toBeInTheDocument()
  })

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

describe('編輯途中重新讀取與儲存結果不確定', () => {
  const EDIT_PATH = `/settings/accounts/${ACCOUNT.id}`
  const DISCOUNT = '整股折扣（折）'
  const MIN_FEE = '整股最低手續費（元）'
  const DISCONNECTED = '網路不穩或伺服器暫時沒有回應。你填的內容都還在，請再按一次完成。'
  const textbox = (name: string) => screen.getByRole('textbox', { name })
  const done = () => screen.getByRole('button', { name: '完成' })
  const patches = () => writes().map(([, body]) => JSON.parse(String(body)) as unknown)

  /** 資料庫的內容（可以途中更換）；寫入照 write 回應 */
  function fakeDatabase(write: () => Promise<{ status: number; json: unknown }>) {
    const database = { accounts: [ACCOUNT, SECOND_ACCOUNT] as unknown[], write }
    request.mockImplementation((method) =>
      method === 'GET' ? Promise.resolve({ status: 200, json: database.accounts }) : database.write(),
    )
    return database
  }
  const disconnected = () => Promise.reject(new TypeError('Failed to fetch'))
  const saved = () => Promise.resolve({ status: 200, json: [ACCOUNT] })
  const refetch = () => window.dispatchEvent(new Event('visibilitychange'))

  async function open(path = EDIT_PATH) {
    renderAt('/settings', path)
    await nameField()
    return userEvent.setup()
  }
  async function retype(user: ReturnType<typeof userEvent.setup>, name: string, value: string) {
    await user.clear(textbox(name))
    await user.type(textbox(name), value)
  }

  it('儲存時斷線，改回原值再送，仍會送出那個欄位', async () => {
    const database = fakeDatabase(disconnected)
    const user = await open()
    await retype(user, DISCOUNT, '3')
    await user.click(done())
    expect(await screen.findByText('無法儲存')).toBeInTheDocument()

    database.write = saved
    await retype(user, DISCOUNT, '6')
    await user.click(done())
    expect(await screen.findByText('設定頁')).toBeInTheDocument()
    expect(patches()).toEqual([{ lot_discount: 3 }, { lot_discount: 6 }])
  })

  it('儲存時斷線、改回原值後重新讀取，保留畫面上的值並照樣送出', async () => {
    const database = fakeDatabase(disconnected)
    const user = await open()
    await retype(user, DISCOUNT, '3')
    await user.click(done())
    await screen.findByText('無法儲存')
    await retype(user, DISCOUNT, '6')

    database.accounts = [{ ...ACCOUNT, lot_discount: 3, lot_min_fee: 28 }, SECOND_ACCOUNT]
    refetch()
    await vi.waitFor(() => expect(textbox(MIN_FEE)).toHaveValue('28'))
    expect(textbox(DISCOUNT)).toHaveValue('6')

    database.write = saved
    await user.click(done())
    await screen.findByText('設定頁')
    expect(patches().at(-1)).toEqual({ lot_discount: 6 })
  })

  it('資料庫擋下的欄位錯誤，改回原值後不送出', async () => {
    fakeDatabase(() =>
      Promise.resolve({
        status: 409,
        json: { code: '23505', message: 'violates unique constraint "broker_accounts_user_id_name_key"' },
      }),
    )
    const user = await open()
    await user.type(await nameField(), '二')
    await user.click(done())
    await vi.waitFor(async () => expect(await nameField()).toHaveAccessibleDescription('已經有同名的帳戶'))
    await user.type(await nameField(), '{Backspace}')
    await user.click(done())

    expect(await screen.findByText('設定頁')).toBeInTheDocument()
    expect(patches()).toHaveLength(1)
  })

  it('重新讀取後，沒動過和改回原值的欄位跟著更新；輸入到一半的文字、焦點、錯誤訊息都保留', async () => {
    const database = fakeDatabase(saved)
    const user = await open()
    await retype(user, MIN_FEE, '25')
    await retype(user, MIN_FEE, '20')
    await user.clear(await nameField())
    await retype(user, DISCOUNT, '6.')
    await vi.waitFor(async () => expect(await nameField()).toHaveAccessibleDescription('請輸入帳戶名稱'))

    database.accounts = [
      { ...ACCOUNT, name: '富邦證券', lot_discount: 3, lot_min_fee: 28, rebate_method: 'monthly' },
      SECOND_ACCOUNT,
    ]
    refetch()
    await vi.waitFor(() => expect(textbox(MIN_FEE)).toHaveValue('28'))
    expect(screen.getByRole('button', { name: '月底退' })).toHaveAttribute('aria-pressed', 'true')
    expect(textbox(DISCOUNT)).toHaveValue('6.')
    expect(textbox(DISCOUNT)).toHaveFocus()
    expect(await nameField()).toHaveValue('')
    expect(await nameField()).toHaveAccessibleDescription('請輸入帳戶名稱')

    // 折扣和剛打開時相同，但和最新的 3 不同，要送出
    await user.type(await nameField(), '國泰')
    await user.click(done())
    await screen.findByText('設定頁')
    expect(patches()).toEqual([{ name: '國泰', lot_discount: 6 }])
  })

  it('別的裝置換了預設後，開關變成關，再打開會送出', async () => {
    const database = fakeDatabase(saved)
    const user = await open()
    expect(await defaultSwitch()).toBeChecked()
    database.accounts = [{ ...ACCOUNT, is_default: false }, { ...SECOND_ACCOUNT, is_default: true }]
    refetch()
    await vi.waitFor(async () => expect(await defaultSwitch()).not.toBeChecked())
    expect(hasUnsavedChanges()).toBe(false)

    await user.click(await defaultSwitch())
    await user.click(done())
    await screen.findByText('設定頁')
    expect(patches()).toEqual([{ is_default: true }])
  })

  it('送出中重新讀取不改動畫面，失敗後才更新沒動過的欄位', async () => {
    let disconnect = () => {}
    const database = fakeDatabase(
      () =>
        new Promise((_resolve, reject) => {
          disconnect = () => reject(new TypeError('Failed to fetch'))
        }),
    )
    const user = await open()
    await retype(user, DISCOUNT, '5')
    await user.click(done())
    await vi.waitFor(() => expect(patches()).toHaveLength(1))

    // 換掉預設時更換說明會消失，用來確認已經讀到最新內容
    database.accounts = [{ ...ACCOUNT, lot_min_fee: 28, is_default: false }, { ...SECOND_ACCOUNT, is_default: true }]
    refetch()
    await vi.waitFor(() => expect(screen.queryByText(DEFAULT_HINT)).not.toBeInTheDocument())
    expect(textbox(MIN_FEE)).toHaveValue('20')
    expect(await defaultSwitch()).toBeChecked()

    disconnect()
    expect(await screen.findByText('無法儲存')).toBeInTheDocument()
    await vi.waitFor(() => expect(textbox(MIN_FEE)).toHaveValue('28'))
    expect(await defaultSwitch()).not.toBeChecked()
    expect(textbox(DISCOUNT)).toHaveValue('5')
  })

  describe.each([
    { market: '台股', first: ACCOUNT, second: SECOND_ACCOUNT },
    { market: '美股', first: US_ACCOUNT, second: SECOND_US_ACCOUNT },
  ])('$market：設為預設時斷線', ({ first, second }) => {
    const swapped = [
      { ...first, is_default: false },
      { ...second, is_default: true },
    ]

    /** 打開開關後送出並斷線；重新讀取先不回應，呼叫 respond 才回應，沒給內容時讀取失敗 */
    async function submitDefault(latest?: unknown[]) {
      const database = fakeDatabase(disconnected)
      database.accounts = [first, second]
      const user = await open(`/settings/accounts/${second.id}`)
      let respond = () => {}
      const held = new Promise<{ status: number; json: unknown }>((resolve) => {
        respond = () => resolve(latest ? { status: 200, json: latest } : { status: 400, json: { code: 'PGRST000' } })
      })
      request.mockImplementation((method) => (method === 'GET' ? held : database.write()))
      const reads = () => request.mock.calls.filter(([method]) => method === 'GET').length
      const readsBefore = reads()
      await user.click(await defaultSwitch())
      await user.click(done())
      await screen.findByText('無法儲存')
      await vi.waitFor(() => expect(reads()).toBeGreaterThan(readsBefore))
      return { user, database, respond }
    }
    /** 沒有修改時按「完成」只讀這一個帳戶；清單的重新讀取照舊 */
    async function finishWithoutChanges(user: ReturnType<typeof userEvent.setup>, latest: unknown) {
      request.mockResolvedValueOnce({ status: 200, json: [latest] })
      await user.click(done())
    }
    /** 留在原頁：只有一張「無法儲存」並說明原因（斷線那張被換掉），開關變回「開」、不能關 */
    async function expectStillDefault() {
      await vi.waitFor(async () => expect(await defaultSwitch()).toBeChecked())
      expect(await screen.findByText('這個帳戶已經是預設帳戶。要更換，請到另一個帳戶開啟。')).toBeInTheDocument()
      expect(screen.getAllByText('無法儲存')).toHaveLength(1)
      expect(screen.queryByText(DISCONNECTED)).not.toBeInTheDocument()
      expect(await defaultSwitch()).toHaveAccessibleDescription(DEFAULT_HINT)
      expect(screen.queryByText('設定頁')).not.toBeInTheDocument()
      expect(screen.queryByText('已更新券商帳戶')).not.toBeInTheDocument()
    }

    it('連續斷線兩次：只有一張「無法儲存」，說明維持網路不穩', async () => {
      const { user } = await submitDefault(swapped)
      expect(screen.getByText(DISCONNECTED)).toBeInTheDocument()
      await user.click(done())
      await vi.waitFor(() => expect(patches()).toHaveLength(2))
      await screen.findByRole('button', { name: '完成' })

      expect(screen.getAllByText('無法儲存')).toHaveLength(1)
      expect(screen.getByText(DISCONNECTED)).toBeInTheDocument()
    })

    it('資料庫已存好：關掉開關，重新讀取後變回「開」、不能關，並顯示更換說明', async () => {
      const { user, respond } = await submitDefault(swapped)
      await user.click(await defaultSwitch())
      expect(await defaultSwitch()).not.toBeChecked()

      respond()
      await vi.waitFor(async () => expect(await defaultSwitch()).toBeChecked())
      expect(await defaultSwitch()).toHaveAccessibleDescription(DEFAULT_HINT)
      await user.click(await defaultSwitch())
      expect(await defaultSwitch()).toBeChecked()
    })

    it('資料庫沒存到：重新讀取後開關保留「開」，再按一次會送出', async () => {
      // 名稱也換掉，用來確認已經讀到最新內容
      const { user, database, respond } = await submitDefault([first, { ...second, name: '富邦' }])
      respond()
      await vi.waitFor(async () => expect(await nameField()).toHaveValue('富邦'))
      expect(await defaultSwitch()).toBeChecked()

      database.write = () => Promise.resolve({ status: 200, json: [swapped[1]] })
      await user.click(done())
      await screen.findByText('設定頁')
      expect(patches()).toEqual([{ is_default: true }, { is_default: true }])
    })

    it('資料庫已存好：重新讀取還沒回應就關掉並按「完成」，留在原頁、開關變回「開」', async () => {
      const { user } = await submitDefault(swapped)
      await user.click(await defaultSwitch())
      await finishWithoutChanges(user, swapped[1])

      await expectStillDefault()
      expect(patches()).toEqual([{ is_default: true }])
    })

    it('資料庫已存好：重新讀取失敗後才關掉並按「完成」，留在原頁、開關變回「開」', async () => {
      // 不重試，直接到重新讀取失敗後的狀態
      queryClient.setDefaultOptions({ queries: { retry: false } })
      const { user, respond } = await submitDefault()
      respond()
      await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0))
      await user.click(await defaultSwitch())
      await finishWithoutChanges(user, swapped[1])

      await expectStillDefault()
      expect(patches()).toEqual([{ is_default: true }])
    })

    it('資料庫已存好：關掉開關並改名後按「完成」，名稱存好、留在原頁；之後別的裝置改名會跟著更新', async () => {
      const { user, database } = await submitDefault(swapped)
      await user.click(await defaultSwitch())
      await retype(user, '帳戶名稱', '富邦')
      const renamed = { ...swapped[1], name: '富邦' }
      database.write = () => Promise.resolve({ status: 200, json: [renamed] })
      await user.click(done())
      await expectStillDefault()
      expect(patches()).toEqual([{ is_default: true }, { name: '富邦' }])

      request.mockResolvedValue({ status: 200, json: [swapped[0], { ...renamed, name: '台新' }] })
      await act(() => queryClient.invalidateQueries())
      await vi.waitFor(async () => expect(await nameField()).toHaveValue('台新'))
    })

    it('送出中讀到存好前的內容，斷線後關掉並按「完成」，仍留在原頁、開關變回「開」', async () => {
      let disconnect = () => {}
      const database = fakeDatabase(
        () =>
          new Promise((_resolve, reject) => {
            disconnect = () => reject(new TypeError('Failed to fetch'))
          }),
      )
      database.accounts = [first, second]
      const user = await open(`/settings/accounts/${second.id}`)
      await user.click(await defaultSwitch())
      await user.click(done())
      await vi.waitFor(() => expect(patches()).toHaveLength(1))
      // 有交易紀錄時會顯示說明，用來確認已經讀到
      database.accounts = [first, { ...second, transactions: [{ id: 'transaction-1' }] }]
      refetch()
      await screen.findByText(/無法刪除/)

      request.mockImplementation(() => new Promise(() => {}))
      disconnect()
      await screen.findByText('無法儲存')
      await user.click(await defaultSwitch())
      expect(await defaultSwitch()).not.toBeChecked()
      await finishWithoutChanges(user, swapped[1])
      await expectStillDefault()
    })

    it('資料庫沒存到：自己關掉後重新讀取，維持「關」，按「完成」可以離開', async () => {
      const latest = { ...second, name: '富邦' }
      const { user, respond } = await submitDefault([first, latest])
      await user.click(await defaultSwitch())
      respond()
      await vi.waitFor(async () => expect(await nameField()).toHaveValue('富邦'))
      expect(await defaultSwitch()).not.toBeChecked()

      await finishWithoutChanges(user, latest)
      expect(await screen.findByText('設定頁')).toBeInTheDocument()
      expect(await screen.findByText('已更新券商帳戶', { selector: 'b' })).toBeInTheDocument()
      expect(patches()).toEqual([{ is_default: true }])
    })

    it('資料庫已存好、沒動開關：重新讀取後是「開」、不能關', async () => {
      const { user, respond } = await submitDefault(swapped)
      respond()
      await vi.waitFor(async () => expect(await defaultSwitch()).toHaveAccessibleDescription(DEFAULT_HINT))
      expect(await defaultSwitch()).toBeChecked()
      await user.click(await defaultSwitch())
      expect(await defaultSwitch()).toBeChecked()
    })

    it('別的裝置設為預設、這一頁沒動過開關：按「完成」照常顯示已更新', async () => {
      const database = fakeDatabase(saved)
      database.accounts = [first, second]
      const user = await open(`/settings/accounts/${second.id}`)
      expect(await defaultSwitch()).not.toBeChecked()
      database.accounts = swapped
      await finishWithoutChanges(user, swapped[1])

      expect(await screen.findByText('設定頁')).toBeInTheDocument()
      expect(await screen.findByText('已更新券商帳戶', { selector: 'b' })).toBeInTheDocument()
      expect(patches()).toEqual([])
    })
  })

  it('資料庫擋下的欄位錯誤，重新讀取後錯誤訊息和填的內容都保留', async () => {
    const database = fakeDatabase(() => {
      database.accounts = [{ ...ACCOUNT, lot_min_fee: 28 }, SECOND_ACCOUNT]
      return Promise.resolve({
        status: 409,
        json: { code: '23505', message: 'violates unique constraint "broker_accounts_user_id_name_key"' },
      })
    })
    const user = await open()
    await user.type(await nameField(), '二')
    await user.click(done())

    await vi.waitFor(() => expect(textbox(MIN_FEE)).toHaveValue('28'))
    expect(await nameField()).toHaveValue('元大證券二')
    expect(await nameField()).toHaveAccessibleDescription('已經有同名的帳戶')
    await vi.waitFor(async () => expect(await nameField()).toHaveFocus())
  })

  it('儲存時帳戶已在別的裝置刪除，留在原頁顯示送出失敗；之後重新讀取才回設定頁', async () => {
    const database = fakeDatabase(() => {
      database.accounts = [SECOND_ACCOUNT]
      return Promise.resolve({ status: 200, json: [] })
    })
    const user = await open()
    await user.type(await nameField(), '二')
    await user.click(done())

    expect(await screen.findByText('無法儲存')).toBeInTheDocument()
    // 等一下再確認：沒有自己重新讀取而離開
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)))
    expect(screen.getByText('無法儲存')).toBeInTheDocument()
    expect(await nameField()).toHaveValue('元大證券二')

    refetch()
    expect(await screen.findByText('設定頁')).toBeInTheDocument()
    expect(screen.queryByText('已更新券商帳戶')).not.toBeInTheDocument()
  })

  it('美股動過換匯點差後，交割幣別和點差都保留，一起送出', async () => {
    const database = fakeDatabase(() => Promise.resolve({ status: 200, json: [US_ACCOUNT] }))
    database.accounts = [US_ACCOUNT]
    const user = await open(`/settings/accounts/${US_ACCOUNT.id}`)
    await retype(user, '換匯點差（元）', '0.08')
    database.accounts = [{ ...US_ACCOUNT, us_fee_rate: 0.3, settlement_currency: 'USD', fx_spread: 0 }]
    refetch()
    await vi.waitFor(() => expect(textbox('手續費率（%）')).toHaveValue('0.3'))
    expect(textbox('換匯點差（元）')).toHaveValue('0.08')

    await user.click(done())
    await screen.findByText('設定頁')
    expect(patches()).toEqual([{ settlement_currency: 'TWD', fx_spread: 0.08 }])
  })
})

describe('切換交割幣別時的換匯點差', () => {
  const FOREIGN_ACCOUNT = { ...US_ACCOUNT, settlement_currency: 'USD', fx_spread: 0 }
  const SPREAD_HINT = '每 1 美元加幾元'
  const spread = () => screen.getByRole('textbox', { name: '換匯點差（元）' })
  const patches = () => writes().map(([, body]) => JSON.parse(String(body)) as unknown)

  function mockAccount(account: typeof US_ACCOUNT) {
    request.mockImplementation(() => Promise.resolve({ status: 200, json: [account] }))
  }
  async function openEdit(account: typeof US_ACCOUNT) {
    mockAccount(account)
    renderAt('/settings', `/settings/accounts/${account.id}`)
    await nameField()
    return userEvent.setup()
  }
  async function openNew() {
    mockAccount(US_ACCOUNT)
    renderAt('/settings/accounts/new')
    await nameField()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: '美股' }))
    return user
  }
  type User = ReturnType<typeof userEvent.setup>
  const toTwd = (user: User) => user.click(screen.getByRole('button', { name: '台幣交割' }))
  const toUsd = (user: User) => user.click(screen.getByRole('button', { name: '外幣交割' }))
  const finish = async (user: User) => {
    await user.click(screen.getByRole('button', { name: '完成' }))
    await screen.findByText('設定頁')
  }
  async function refetchWith(account: typeof US_ACCOUNT) {
    mockAccount(account)
    window.dispatchEvent(new Event('visibilitychange'))
    await vi.waitFor(() =>
      expect(screen.getByRole('textbox', { name: '手續費率（%）' })).toHaveValue(String(account.us_fee_rate)),
    )
  }

  it('存的是外幣交割：切成台幣交割顯示 0.03，並存成 0.03', async () => {
    const user = await openEdit(FOREIGN_ACCOUNT)
    await toTwd(user)
    expect(spread()).toHaveValue('0.03')
    await finish(user)
    expect(patches()).toEqual([{ settlement_currency: 'TWD', fx_spread: 0.03 }])
  })

  it.each(['直接切回', '清空點差後切回'])('存的是外幣交割：切成台幣交割再%s外幣交割，不算改過', async (how) => {
    const user = await openEdit(FOREIGN_ACCOUNT)
    await toTwd(user)
    expect(hasUnsavedChanges()).toBe(true)
    if (how.startsWith('清空')) await user.clear(spread())
    await toUsd(user)
    expect(hasUnsavedChanges()).toBe(false)
    await finish(user)
    expect(patches()).toEqual([])
  })

  it.each([0.05, 0])('存的點差是 %s：切外幣再切回台幣，仍是原本的值，不算改過', async (fx_spread) => {
    const user = await openEdit({ ...US_ACCOUNT, fx_spread })
    await toUsd(user)
    await toTwd(user)
    expect(spread()).toHaveValue(String(fx_spread))
    expect(hasUnsavedChanges()).toBe(false)
  })

  it('台幣交割改成外幣交割，點差存 0', async () => {
    const user = await openEdit({ ...US_ACCOUNT, fx_spread: 0.05 })
    await toUsd(user)
    await finish(user)
    expect(patches()).toEqual([{ settlement_currency: 'USD', fx_spread: 0 }])
  })

  describe.each([
    { page: '新增頁', open: openNew },
    { page: '編輯頁', open: () => openEdit({ ...US_ACCOUNT, fx_spread: 0.05 }) },
  ])('$page', ({ open }) => {
    it.each(['0.08', '0', '-1'])('填「%s」後切外幣再切回台幣，保留填的值', async (value) => {
      const user = await open()
      await user.clear(spread())
      await user.type(spread(), value)
      await toUsd(user)
      await toTwd(user)
      expect(spread()).toHaveValue(value)
    })

    it.each(['清空', '只留空白'])('%s後切外幣再切回台幣，變成 0.03，不留錯誤訊息', async (how) => {
      const user = await open()
      await user.clear(spread())
      if (how === '只留空白') await user.type(spread(), ' ')
      await user.tab()
      await vi.waitFor(() => expect(spread()).toHaveAccessibleDescription('請輸入換匯點差'))
      await toUsd(user)
      await toTwd(user)
      expect(spread()).toHaveValue('0.03')
      expect(spread()).toHaveAccessibleDescription(SPREAD_HINT)
    })
  })

  it('清空點差後按已選的台幣交割，不算切換，維持空白', async () => {
    const user = await openNew()
    await user.clear(spread())
    await toTwd(user)
    expect(spread()).toHaveValue('')
  })

  it('沒動過時別的裝置改成外幣交割，更新後切成台幣交割顯示 0.03', async () => {
    const user = await openEdit({ ...US_ACCOUNT, fx_spread: 0.05 })
    await refetchWith({ ...FOREIGN_ACCOUNT, us_fee_rate: 0.3 })
    expect(screen.queryByRole('textbox', { name: '換匯點差（元）' })).not.toBeInTheDocument()
    expect(hasUnsavedChanges()).toBe(false)
    await toTwd(user)
    expect(spread()).toHaveValue('0.03')
    await finish(user)
    expect(patches()).toEqual([{ settlement_currency: 'TWD', fx_spread: 0.03 }])
  })

  it('填過點差後切回外幣交割，重新讀取後再切成台幣交割，仍是填的值', async () => {
    const user = await openEdit(FOREIGN_ACCOUNT)
    await toTwd(user)
    await user.clear(spread())
    await user.type(spread(), '0.08')
    await toUsd(user)
    await refetchWith({ ...FOREIGN_ACCOUNT, us_fee_rate: 0.3 })
    await toTwd(user)
    expect(spread()).toHaveValue('0.08')
  })
})
