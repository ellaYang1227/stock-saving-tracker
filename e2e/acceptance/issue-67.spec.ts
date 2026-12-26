import { expect, type Locator, type Page } from '@playwright/test'
import type { SupabaseClient } from '@supabase/supabase-js'
import { test as base } from '../localSupabase.ts'

// https://github.com/ellaYang1227/stock-saving-tracker/issues/67
// US-1.4 券商帳戶與手續費
//
// 連本機 Supabase，每個測試用自己的測試使用者（user），結束後自動清掉。
// 帳戶一律從畫面新增；只有「已有交易、股利紀錄」與「另一個使用者」用 admin 準備，因為目前沒有畫面可以做。
// 換匯點差實際存了多少（外幣交割時畫面上看不到）也用 admin 讀資料庫確認（T61～T64）。
//
// 畫面的約定（文字照原型與 issue〈規則或規格〉）：
// - 設定頁清單的一列是一個連結或按鈕，包含名稱、標籤與第二行說明
// - 台股／美股、折扣方式這類選項，以及「設為預設帳戶」，照原型用 <button>，不用藏起來的原生 radio、checkbox（label 會擋住點擊）。
//   有沒有選取用 aria-pressed；或加上 role（選項用 radio、tab，開關用 switch），配 aria-checked、aria-selected
// - 欄位錯誤用 aria-invalid、aria-describedby 和欄位關聯（CLAUDE.md〈表單〉）
//
// 這個檔案沒有測的驗收條件（issue〈已確認〉Q7）：
// - AC2「先收原價，並顯示月底退還金額」：計算由單元測試驗證，畫面等 US-2.1 的新增交易表單
// - AC3「新增交易時自動帶入手續費，也可手動修改」：同上
// - AC4「修改費率只影響之後的交易，不改寫舊紀錄」：等 US-2.1，這裡只確認卡片最下面的說明文字
// - AC5「記錄換匯、美股交易換算時使用點差」：在 US-10.3、US-2.1
// 「刪除預設帳戶後由同市場最早新增的接手」平常在畫面上走不到（還有其他同市場帳戶時，預設帳戶不顯示刪除，Q21、Q22），由 supabase/tests/ 驗證

type Market = '台股' | '美股'
type RecordKind = '交易' | '股利'

const TW_DEFAULTS = {
  '整股折扣（折）': '6',
  '零股折扣（折）': '6',
  '整股最低手續費（元）': '20',
  '零股最低手續費（元）': '1',
  '定期定額每筆手續費（元）': '1',
  '股利匯費（元）': '10',
}
const SPREAD = '換匯點差（元）'
const SPREAD_HINT = '每 1 美元加幾元'
const US_DEFAULTS = { '手續費率（%）': '0.25', '最低手續費（美元）': '15', [SPREAD]: '0.03' }

const EMPTY_TITLE = '還沒有券商帳戶'
const USED_NOTE = '這個帳戶已有交易或股利紀錄，無法刪除。'
const CARD_NOTE = '修改費率只影響之後的交易，不會改寫舊紀錄。'
const DEFAULT_HINT = '要更換預設帳戶，請到另一個帳戶開啟'
// 錯誤文字（Ella，2026-12-25）；小數位數太多、清空時的文字沒有定，只檢查有錯誤
const DUPLICATE_NAME = '已經有同名的帳戶'
const NEGATIVE = '不能小於 0'
// 載入失敗前會自動重試幾次，等久一點
const LOAD_ERROR_TIMEOUT = 45_000
// 直接開網址再被帶回設定頁：可能要先等讀取帳戶重試完（約 7 秒）
const REDIRECT_TIMEOUT = 20_000

/** addRecord：替帳戶加一筆交易或股利，用只屬於這個測試的標的，結束後清掉 */
const test = base.extend<{ addRecord: (accountName: string, kind: RecordKind, market?: Market) => Promise<void> }>({
  addRecord: async ({ user }, use) => {
    const { admin } = user
    const securityIds: number[] = []

    await use(async (accountName, kind, market = '台股') => {
      const account = await admin
        .from('broker_accounts')
        .select('id')
        .eq('user_id', user.id)
        .eq('name', accountName)
        .single<{ id: string }>()
      if (account.error) throw new Error(`找不到帳戶「${accountName}」：${account.error.message}`)

      const symbol = `T${crypto.randomUUID().slice(0, 8)}`
      const security = await admin
        .from('securities')
        .insert({
          ...(market === '台股' ? { market: 'TW', currency: 'TWD' } : { market: 'US', currency: 'USD' }),
          symbol,
          name: `測試標的 ${symbol}`,
        })
        .select('id')
        .single<{ id: number }>()
      if (security.error) throw new Error(`無法建立測試標的：${security.error.message}`)
      securityIds.push(security.data.id)

      const common = { user_id: user.id, account_id: account.data.id, security_id: security.data.id }
      const trade = { ...common, quantity: 1000, price: 50 }
      const { error } =
        kind === '交易'
          ? // 買進後全部賣出：已經沒有持股，但有交易紀錄
            await admin.from('transactions').insert([
              { ...trade, side: 'buy', trade_date: '2026-12-01' },
              { ...trade, side: 'sell', trade_date: '2026-12-02' },
            ])
          : await admin.from('dividends').insert({ ...common, pay_date: '2026-12-01', amount: 100, status: 'received' })
      if (error) throw new Error(`無法建立${kind}紀錄：${error.message}`)
    })

    if (securityIds.length === 0) return
    for (const [table, column] of [
      ['transactions', 'security_id'],
      ['dividends', 'security_id'],
      ['securities', 'id'],
    ] as const) {
      const { error } = await admin.from(table).delete().in(column, securityIds)
      if (error) throw new Error(`無法清除 ${table}：${error.message}`)
    }
  },
})

test.describe.configure({ timeout: 90_000 })
// 找不到按鈕或欄位時 15 秒就失敗，不用等到整個測試逾時
test.use({ actionTimeout: 15_000 })

// ---- 找畫面上的東西 ----

/** 按鈕或連結，不管用哪一種做 */
function action(scope: Page | Locator, name: string | RegExp) {
  return scope.getByRole('button', { name, exact: true }).or(scope.getByRole('link', { name, exact: true }))
}

/** 分段切換的選項：<button>，可以加 role="radio" 或 role="tab" */
function choice(page: Page, name: string) {
  return page
    .getByRole('button', { name, exact: true })
    .or(page.getByRole('radio', { name, exact: true }))
    .or(page.getByRole('tab', { name, exact: true }))
    .and(page.locator('button'))
}

/** 「設為預設帳戶」開關：<button>，可以加 role="switch" */
function defaultSwitch(page: Page) {
  const name = '設為預設帳戶'
  return page.getByRole('button', { name }).or(page.getByRole('switch', { name })).and(page.locator('button'))
}

/** 欄位；從標籤開頭比對，必填的「*」不影響 */
function field(page: Page, label: string) {
  return page.getByLabel(new RegExp(`^${label}`))
}

/** 設定頁上的「＋新增」，或還沒有帳戶時的「新增券商帳戶」 */
function addButton(page: Page) {
  return action(page.getByRole('main'), /^[＋+]?\s*新增(券商帳戶)?$/).first()
}

/** 設定頁清單裡的一列；用 RegExp 比對才會區分大小寫 */
function row(page: Page, text: string) {
  const main = page.getByRole('main')
  return main.getByRole('link').or(main.getByRole('button')).filter({ hasText: new RegExp(text) })
}

/** 畫面上的提示卡（不算報讀用的同一段文字） */
function toast(page: Page, text: string) {
  return page.getByText(text, { exact: true }).and(page.locator(':not([role="status"] *):not([role="alert"] *)'))
}

function confirmDialog(page: Page) {
  return page.getByRole('alertdialog', { name: '刪除這個帳戶？' })
}

// ---- 操作 ----

async function openSettings(page: Page, devUrl: string) {
  await page.goto(`${devUrl}settings`)
  // 開發伺服器第一次開頁要邊載入邊編譯，等久一點
  await expect(page.getByRole('heading', { level: 1, name: '設定' })).toBeVisible({ timeout: 30_000 })
}

async function openAddPage(page: Page, market: Market = '台股') {
  await addButton(page).click()
  await expect(page.getByRole('heading', { name: '新增券商帳戶', exact: true })).toBeVisible()
  await choice(page, market).click()
  await expectSelected(choice(page, market), true)
}

async function fillFields(page: Page, values: Record<string, string>) {
  for (const [label, value] of Object.entries(values)) await field(page, label).fill(value)
}

async function save(page: Page) {
  await action(page, '儲存').click()
}

async function finishEdit(page: Page) {
  await action(page, '完成').click()
}

/** 從設定頁新增一個帳戶，存好後回到設定頁 */
async function addAccount(
  page: Page,
  name: string,
  options: { market?: Market; fields?: Record<string, string>; choices?: string[]; isDefault?: boolean } = {},
) {
  await openAddPage(page, options.market)
  await fillFields(page, { 帳戶名稱: name, ...options.fields })
  for (const option of options.choices ?? []) await choice(page, option).click()
  if (options.isDefault) await defaultSwitch(page).click()
  await save(page)
  await expectSettings(page)
  await expect(row(page, name)).toBeVisible()
}

async function openAccount(page: Page, name: string) {
  await row(page, name).click()
  await expect(page.getByRole('heading', { name: '券商帳戶', exact: true })).toBeVisible()
  await expect(field(page, '帳戶名稱')).toHaveValue(name)
}

/** 同一個使用者的另一個分頁，停在設定頁；登入狀態存在 localStorage，兩個分頁共用 */
async function openOtherTab(page: Page, devUrl: string) {
  const other = await page.context().newPage()
  await openSettings(other, devUrl)
  return other
}

/** 從設定頁打開帳戶，改完儲存，回到設定頁；先選選項再填欄位，因為換匯點差要台幣交割才會出現 */
async function editAccount(
  page: Page,
  name: string,
  { choices = [], fields = {} }: { choices?: string[]; fields?: Record<string, string> },
) {
  await openAccount(page, name)
  for (const option of choices) await choice(page, option).click()
  await fillFields(page, fields)
  await finishEdit(page)
  await expectSettings(page)
}

/**
 * 切到別的 App 再切回來，等 App 重新讀取帳戶。
 * Playwright 的分頁一直算在前景，換分頁不會有事件，所以照瀏覽器的順序送出：先變成看不到，再變回看得到
 */
async function leaveAndReturn(page: Page) {
  const reading = page.waitForRequest(
    (request) => request.method() === 'GET' && request.url().includes('/rest/v1/broker_accounts'),
  )
  await page.evaluate(() => {
    const notify = () => document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    window.dispatchEvent(new Event('blur'))
    notify()
    // 拿掉上面的設定，恢復瀏覽器原本的值（visible）
    Reflect.deleteProperty(document, 'visibilityState')
    notify()
    window.dispatchEvent(new Event('focus'))
  })
  const response = await (await reading).response()
  expect(response?.ok(), '切回來後重新讀取帳戶').toBe(true)
}

/** 從設定頁打開帳戶，設為預設並儲存，回到設定頁 */
async function makeDefault(page: Page, name: string) {
  await openAccount(page, name)
  await expectSelected(defaultSwitch(page), false)
  await defaultSwitch(page).click()
  await finishEdit(page)
  await expectSettings(page)
  await expect(row(page, name)).toContainText('預設')
}

/** 從設定頁打開帳戶並刪除，回到設定頁 */
async function deleteAccount(page: Page, name: string) {
  await openAccount(page, name)
  await action(page, '刪除這個帳戶').click()
  await action(confirmDialog(page), '刪除').click()
  await expectSettings(page)
  await expect(row(page, name)).toHaveCount(0)
}

/** 讓寫入資料庫的請求都失敗，讀取照常；回傳的函式用來恢復 */
async function breakWrites(page: Page) {
  const url = '**/rest/v1/**'
  await page.route(url, (route) =>
    ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method()) ? route.fallback() : route.abort(),
  )
  return () => page.unroute(url)
}

// ---- 檢查 ----

const SETTINGS_URL = /\/settings\/?$/

async function expectSettings(page: Page, timeout?: number) {
  await expect(page).toHaveURL(SETTINGS_URL, { timeout })
  await expect(page.getByRole('heading', { level: 1, name: '設定' })).toBeVisible({ timeout })
}

async function expectSelected(option: Locator, selected: boolean) {
  await expect
    .poll(() =>
      option.evaluate((el) =>
        ['aria-pressed', 'aria-checked', 'aria-selected'].some((name) => el.getAttribute(name) === 'true'),
      ),
    )
    .toBe(selected)
}

async function expectFields(page: Page, values: Record<string, string>) {
  for (const [label, value] of Object.entries(values)) await expect(field(page, label), label).toHaveValue(value)
}

/** 欄位下方、用 aria-describedby 關聯的文字（錯誤或說明） */
async function textsBelow(target: Locator) {
  const texts = await target.evaluate((el) => {
    const ids = (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
    const fieldBottom = el.getBoundingClientRect().bottom
    return ids
      .map((id) => document.getElementById(id))
      .filter((node) => node !== null && node.getBoundingClientRect().top >= fieldBottom)
      .map((node) => node?.textContent?.trim() ?? '')
  })
  return texts.filter((text) => text !== '')
}

/** 欄位標示為錯誤，而且下方只有錯誤文字、沒有說明（Q27）；有給 message 時文字要完全相同 */
async function expectFieldError(target: Locator, message?: string) {
  await expect(target).toHaveAttribute('aria-invalid', 'true')
  const errors = await textsBelow(target)
  expect(errors.join('\n'), '有錯誤時不顯示說明').not.toContain(SPREAD_HINT)
  if (message) expect(errors, '欄位下方的錯誤文字').toEqual([message])
  else expect(errors, '欄位下方要有錯誤文字').not.toEqual([])
}

/** 資料庫存的交割幣別和換匯點差 */
async function expectSavedSpread(
  { id, admin }: { id: string; admin: SupabaseClient },
  name: string,
  expected: { settlement_currency: 'TWD' | 'USD'; fx_spread: number },
) {
  const { data, error } = await admin
    .from('broker_accounts')
    .select('settlement_currency, fx_spread')
    .eq('user_id', id)
    .eq('name', name)
    .single<{ settlement_currency: string; fx_spread: number }>()
  if (error) throw new Error(`讀不到帳戶「${name}」：${error.message}`)
  expect(data, '資料庫存的交割幣別和換匯點差').toEqual(expected)
}

/** 在新增頁填不能接受的值，按儲存後欄位下方要有錯誤；最後填回可以接受的 1 */
async function expectRejected(page: Page, label: string, value: string, message?: string) {
  await test.step(`${label}填「${value}」`, async () => {
    const target = field(page, label)
    // 先填正確的值讓錯誤消失，才知道下一個錯誤是新的
    await target.fill('1')
    await expect(target).not.toHaveAttribute('aria-invalid', 'true')
    await target.fill(value)
    await save(page)
    await expectFieldError(target, message)
    await target.fill('1')
  })
}

/** 送出被擋下：還在新增頁，回設定頁看也沒有任何帳戶 */
async function expectNothingSaved(page: Page, devUrl: string) {
  await expect(page.getByRole('heading', { name: '新增券商帳戶', exact: true })).toBeVisible()
  await openSettings(page, devUrl)
  await expect(page.getByText(EMPTY_TITLE, { exact: true })).toBeVisible()
}

/** 重新整理並等資料都讀完，再確認沒有「刪除這個帳戶」，避免只是還沒出現 */
async function expectCannotDelete(page: Page, name: string) {
  await page.reload()
  await expect(field(page, '帳戶名稱')).toHaveValue(name, { timeout: 30_000 })
  await page.waitForLoadState('networkidle')
  await expect(action(page, '刪除這個帳戶')).toHaveCount(0)
}

// ---- 測試 ----

test.describe('AC1 新增與編輯帳戶', () => {
  test.beforeEach(async ({ page, devUrl, user: _user }) => {
    await openSettings(page, devUrl)
  })

  test('AC1 T1 新增台股帳戶時，各欄位先帶入預設值', async ({ page }) => {
    await openAddPage(page)
    await expectFields(page, { 帳戶名稱: '', ...TW_DEFAULTS })
    await expectSelected(choice(page, '當下扣'), true)
    await expectSelected(choice(page, '月底退'), false)
    // 第一個帳戶儲存後會自動成為預設（T33），但新增頁的開關一開始仍是關
    await expectSelected(defaultSwitch(page), false)
    await expect(field(page, '換匯點差'), '台股沒有換匯點差').toHaveCount(0)
  })

  test('AC1 T2 新增兩個台股帳戶，各自的手續費設定不同，重新整理後還在', async ({ page }) => {
    const first = {
      '整股折扣（折）': '2.8',
      '零股折扣（折）': '5.25',
      '整股最低手續費（元）': '25',
      '零股最低手續費（元）': '2',
      '定期定額每筆手續費（元）': '3',
      '股利匯費（元）': '12',
    }
    await addAccount(page, '元大證券', { fields: first })
    await addAccount(page, '國泰證券')

    await page.reload()
    const firstRow = row(page, '元大證券')
    await expect(firstRow).toContainText(/整股\s*2\.8\s*折/)
    await expect(firstRow).toContainText(/零股\s*5\.25\s*折/)
    await expect(firstRow).toContainText(/最低\s*25／2\s*元/)
    await expect(firstRow).toContainText(/定期定額\s*3\s*元/)
    await expect(firstRow).toContainText('當下扣')
    await expect(row(page, '國泰證券')).toContainText(/最低\s*20／1\s*元/)

    await openAccount(page, '元大證券')
    await expectFields(page, first)
    await finishEdit(page)
    await openAccount(page, '國泰證券')
    await expectFields(page, TW_DEFAULTS)
  })

  test('AC1 T3 折扣 10 折、各項費用 0 元可以儲存', async ({ page }) => {
    const values = {
      '整股折扣（折）': '10',
      '零股折扣（折）': '10',
      '整股最低手續費（元）': '0',
      '零股最低手續費（元）': '0',
      '定期定額每筆手續費（元）': '0',
      '股利匯費（元）': '0',
    }
    await addAccount(page, '元大證券', { fields: values })
    await openAccount(page, '元大證券')
    await expectFields(page, values)
  })

  for (const label of ['整股折扣（折）', '零股折扣（折）']) {
    test(`AC1 T4 ${label}填 0、負數、超過 10 或 3 位小數時不能儲存`, async ({ page, devUrl }) => {
      await openAddPage(page)
      await fillFields(page, { 帳戶名稱: '元大證券' })
      await expectRejected(page, label, '0', '折數要大於 0')
      await expectRejected(page, label, '-1', '折數要大於 0')
      await expectRejected(page, label, '10.1', '折數最多 10 折')
      await expectRejected(page, label, '2.855')
      await expectNothingSaved(page, devUrl)
    })
  }

  test('AC1 T5 台股的各項費用填負數或小數時不能儲存', async ({ page, devUrl }) => {
    await openAddPage(page)
    await fillFields(page, { 帳戶名稱: '元大證券' })
    for (const label of Object.keys(TW_DEFAULTS).filter((name) => name.includes('（元）'))) {
      await expectRejected(page, label, '-1', NEGATIVE)
      await expectRejected(page, label, '1.5')
    }
    await expectNothingSaved(page, devUrl)
  })

  test('AC1 T6 編輯後按「完成」，回設定頁並顯示「已更新券商帳戶」，重新整理後還在', async ({ page }) => {
    await addAccount(page, '元大證券')
    await openAccount(page, '元大證券')
    await fillFields(page, { '整股折扣（折）': '3.5' })
    await finishEdit(page)

    await expect(toast(page, '已更新券商帳戶')).toBeVisible()
    await expectSettings(page)
    await page.reload()
    await expect(row(page, '元大證券')).toContainText(/整股\s*3\.5\s*折/)
  })

  test('AC1 T7 新增成功後回設定頁並顯示「已新增券商帳戶」', async ({ page }) => {
    await openAddPage(page)
    await fillFields(page, { 帳戶名稱: '元大證券' })
    await save(page)
    await expect(toast(page, '已新增券商帳戶')).toBeVisible()
    await expectSettings(page)
  })

  test('AC1 T8 新增時儲存失敗，留在原頁、內容保留，再按一次可以存', async ({ page }) => {
    await openAddPage(page)
    await fillFields(page, { 帳戶名稱: '元大證券', '整股折扣（折）': '2.8' })
    const restore = await breakWrites(page)
    await save(page)

    await expect(toast(page, '無法儲存')).toBeVisible()
    await expect(page.getByRole('heading', { name: '新增券商帳戶', exact: true })).toBeVisible()
    await expectFields(page, { 帳戶名稱: '元大證券', '整股折扣（折）': '2.8' })

    await restore()
    await save(page)
    await expectSettings(page)
    await expect(row(page, '元大證券')).toBeVisible()
  })

  test('AC1 T9 編輯時儲存失敗，留在原頁、內容保留，再按一次可以存', async ({ page }) => {
    await addAccount(page, '元大證券')
    await openAccount(page, '元大證券')
    await fillFields(page, { '整股折扣（折）': '3.5' })
    const restore = await breakWrites(page)
    await finishEdit(page)

    await expect(toast(page, '無法儲存')).toBeVisible()
    await expect(page.getByRole('heading', { name: '券商帳戶', exact: true })).toBeVisible()
    await expectFields(page, { 帳戶名稱: '元大證券', '整股折扣（折）': '3.5' })

    await restore()
    await finishEdit(page)
    await expectSettings(page)
    await expect(row(page, '元大證券')).toContainText(/整股\s*3\.5\s*折/)
  })

  test('AC1 T10 新增頁「取消」在最上面、「儲存」在最下面，填了內容按「取消」直接回設定頁，沒有新增', async ({ page }) => {
    await openAddPage(page)
    const cancel = await action(page, '取消').boundingBox()
    const name = await field(page, '帳戶名稱').boundingBox()
    const lastField = await defaultSwitch(page).boundingBox()
    const submit = await action(page, '儲存').boundingBox()
    if (!cancel || !name || !lastField || !submit) throw new Error('有按鈕或欄位沒有顯示')
    expect(cancel.y, '「取消」在欄位上方').toBeLessThan(name.y)
    expect(submit.y, '「儲存」在最後一個欄位下方').toBeGreaterThan(lastField.y)

    // 如果跳出詢問，就不會直接回設定頁，這裡會失敗
    await fillFields(page, { 帳戶名稱: '元大證券', '整股折扣（折）': '2.8' })
    await action(page, '取消').click()
    await expectSettings(page)
    await expect(page.getByText(EMPTY_TITLE, { exact: true })).toBeVisible()
  })

  test('AC1 T35 新增頁切換台股、美股時，兩邊填的內容各自保留', async ({ page }) => {
    const tw = { 帳戶名稱: '元大證券', '整股折扣（折）': '2.8', '股利匯費（元）': '12' }
    const us = { 帳戶名稱: '永豐美股', '手續費率（%）': '0.3', [SPREAD]: '0.05' }
    await openAddPage(page)
    await fillFields(page, tw)
    await choice(page, '月底退').click()

    await choice(page, '美股').click()
    await expectFields(page, { 帳戶名稱: '', ...US_DEFAULTS })
    await fillFields(page, us)
    await choice(page, '海外券商').click()

    await choice(page, '台股').click()
    await expectFields(page, tw)
    await expectSelected(choice(page, '月底退'), true)

    await choice(page, '美股').click()
    await expectFields(page, us)
    await expectSelected(choice(page, '海外券商'), true)

    // 只儲存目前選的市場
    await save(page)
    await expectSettings(page)
    await expect(row(page, '永豐美股')).toBeVisible()
    await expect(row(page, '元大證券')).toHaveCount(0)
  })

  for (const [market, defaults] of [
    ['台股', TW_DEFAULTS],
    ['美股', US_DEFAULTS],
  ] as const) {
    test(`AC1 T36 ${market}的數字欄位清空時不能儲存`, async ({ page, devUrl }) => {
      await openAddPage(page, market)
      await fillFields(page, { 帳戶名稱: '元大證券' })
      for (const label of Object.keys(defaults)) await expectRejected(page, label, '')
      await expectNothingSaved(page, devUrl)
    })
  }
})

test.describe('AC2 折扣方式', () => {
  test('AC2 T11 可以選月底退、再改回當下扣，清單跟著改變', async ({ page, devUrl, user: _user }) => {
    await openSettings(page, devUrl)
    await addAccount(page, '元大證券', { choices: ['月底退'] })
    await page.reload()
    await expect(row(page, '元大證券')).toContainText('月底退')

    await openAccount(page, '元大證券')
    await expectSelected(choice(page, '月底退'), true)
    await expectSelected(choice(page, '當下扣'), false)
    await choice(page, '當下扣').click()
    await finishEdit(page)
    await expectSettings(page)
    await expect(row(page, '元大證券')).toContainText('當下扣')
    await expect(row(page, '元大證券')).not.toContainText('月底退')
  })
})

test.describe('AC3 預設帳戶', () => {
  test.beforeEach(async ({ page, devUrl, user: _user }) => {
    await openSettings(page, devUrl)
  })

  test('AC3 T12 設定新的預設帳戶時，原本的自動取消', async ({ page }) => {
    await addAccount(page, '元大證券', { isDefault: true })
    await expect(row(page, '元大證券')).toContainText('預設')

    await test.step('新增時設為預設', async () => {
      await addAccount(page, '國泰證券', { isDefault: true })
      await expect(row(page, '國泰證券')).toContainText('預設')
      await expect(row(page, '元大證券')).not.toContainText('預設')
    })

    await test.step('編輯時設為預設', async () => {
      await openAccount(page, '元大證券')
      await expectSelected(defaultSwitch(page), false)
      await defaultSwitch(page).click()
      await finishEdit(page)
      await expectSettings(page)
      await page.reload()
      await expect(row(page, '元大證券')).toContainText('預設')
      await expect(row(page, '國泰證券')).not.toContainText('預設')
    })
  })

  test('AC3 T13 目前的預設帳戶不顯示刪除，改設另一個帳戶為預設後才可以刪除', async ({ page }) => {
    await addAccount(page, '富邦證券')
    await addAccount(page, '國泰證券')
    await expect(row(page, '富邦證券')).toContainText('預設')

    await test.step('預設帳戶不顯示刪除，也沒有另外的說明', async () => {
      await openAccount(page, '富邦證券')
      await expectCannotDelete(page, '富邦證券')
      await expectSelected(defaultSwitch(page), true)
      await expect(page.getByText(/刪除/), '沒有任何和刪除有關的說明').toHaveCount(0)
      await finishEdit(page)
      await expectSettings(page)
    })

    await test.step('把另一個帳戶設為預設', async () => {
      await openAccount(page, '國泰證券')
      await expect(action(page, '刪除這個帳戶'), '還不是預設時可以刪除').toBeVisible()
      await defaultSwitch(page).click()
      await finishEdit(page)
      await expectSettings(page)
      await expect(row(page, '國泰證券')).toContainText('預設')
    })

    await test.step('新的預設帳戶不顯示刪除', async () => {
      await openAccount(page, '國泰證券')
      await expectCannotDelete(page, '國泰證券')
      await finishEdit(page)
      await expectSettings(page)
    })

    await test.step('原本的預設帳戶可以刪除，預設不變', async () => {
      await deleteAccount(page, '富邦證券')
      await page.reload()
      await expect(row(page, '國泰證券')).toContainText('預設')
      await expect(row(page, '富邦證券')).toHaveCount(0)
    })
  })

  test('AC3 T33 第一個台股帳戶沒開「設為預設帳戶」，儲存後也自動成為預設', async ({ page }) => {
    await addAccount(page, '永豐美股', { market: '美股' })
    await addAccount(page, '元大證券')
    await addAccount(page, '國泰證券')

    await page.reload()
    await expect(row(page, '元大證券')).toContainText('預設')
    await expect(row(page, '國泰證券'), '第二個不會自動成為預設').not.toContainText('預設')
    await expect(row(page, '永豐美股'), '美股的預設不受台股影響').toContainText('預設')
  })

  test('AC3 T43 第一個美股帳戶沒開「設為預設帳戶」，儲存後也自動成為預設', async ({ page }) => {
    await addAccount(page, '元大證券')
    await addAccount(page, '永豐美股', { market: '美股' })
    await addAccount(page, '國泰美股', { market: '美股' })

    await page.reload()
    await expect(row(page, '永豐美股')).toContainText('預設')
    await expect(row(page, '國泰美股'), '第二個不會自動成為預設').not.toContainText('預設')
    await expect(row(page, '元大證券'), '台股的預設不受美股影響').toContainText('預設')
  })

  test('AC3 T44 台股、美股各有一個預設，更換其中一個不影響另一個市場', async ({ page }) => {
    /** 重新整理後，四個帳戶裡只有這兩個是預設 */
    const expectDefaults = async (tw: string, us: string) => {
      await page.reload()
      for (const name of ['元大證券', '國泰證券', '永豐美股', '國泰美股']) {
        const account = row(page, name)
        if (name === tw || name === us) await expect(account, name).toContainText('預設')
        else {
          await expect(account, name).toBeVisible()
          await expect(account, name).not.toContainText('預設')
        }
      }
    }
    await addAccount(page, '元大證券')
    await addAccount(page, '永豐美股', { market: '美股' })
    await addAccount(page, '國泰證券')

    await test.step('新增美股帳戶時設為預設', async () => {
      await addAccount(page, '國泰美股', { market: '美股', isDefault: true })
      await expectDefaults('元大證券', '國泰美股')
    })
    await test.step('編輯美股帳戶時設為預設', async () => {
      await makeDefault(page, '永豐美股')
      await expectDefaults('元大證券', '永豐美股')
    })
    await test.step('編輯台股帳戶時設為預設', async () => {
      await makeDefault(page, '國泰證券')
      await expectDefaults('國泰證券', '永豐美股')
    })
  })

  test('AC3 T45 新增頁的台股、美股各有自己的「設為預設帳戶」開關', async ({ page }) => {
    await openAddPage(page)
    await defaultSwitch(page).click()
    await expectSelected(defaultSwitch(page), true)

    await choice(page, '美股').click()
    await expectSelected(defaultSwitch(page), false)
    await choice(page, '台股').click()
    await expectSelected(defaultSwitch(page), true)
  })

  for (const others of [[], ['國泰美股']]) {
    const title = others.length === 0 ? '只有一個美股帳戶' : '還有其他美股帳戶'
    test(`AC3 T46 ${title}時，目前的美股預設帳戶不能直接關掉預設`, async ({ page }) => {
      await addAccount(page, '永豐美股', { market: '美股' })
      for (const name of others) await addAccount(page, name, { market: '美股' })
      await openAccount(page, '永豐美股')
      await expectSelected(defaultSwitch(page), true)
      // force：開關可能是停用的，照樣按下去確認沒有作用
      await defaultSwitch(page).click({ force: true })
      await expectSelected(defaultSwitch(page), true)

      await finishEdit(page)
      await expectSettings(page)
      await page.reload()
      await expect(row(page, '永豐美股')).toContainText('預設')
    })
  }

  for (const market of ['台股', '美股'] as const) {
    test(`AC3 T47 ${market}的預設帳戶在開關下方說明怎麼更換，新增頁與非預設帳戶不顯示`, async ({ page }) => {
      const hint = page.getByText(DEFAULT_HINT, { exact: true })
      await openAddPage(page, market)
      await expect(defaultSwitch(page)).toBeVisible()
      await expect(hint).toHaveCount(0)
      await action(page, '取消').click()
      await expectSettings(page)

      await addAccount(page, '元大證券', { market })
      await addAccount(page, '國泰證券', { market })
      await openAccount(page, '元大證券')
      await expect(hint).toBeVisible()
      const switchBox = await defaultSwitch(page).boundingBox()
      const hintBox = await hint.boundingBox()
      if (!switchBox || !hintBox) throw new Error('開關或說明沒有顯示')
      expect(hintBox.y, '說明在開關下方').toBeGreaterThan(switchBox.y)
      await finishEdit(page)
      await expectSettings(page)

      await openAccount(page, '國泰證券')
      await expectSelected(defaultSwitch(page), false)
      await expect(hint).toHaveCount(0)
    })
  }

  for (const others of [[], ['國泰證券']]) {
    const title = others.length === 0 ? '只有一個台股帳戶' : '還有其他台股帳戶'
    test(`AC3 T34 ${title}時，目前的預設帳戶不能直接關掉預設`, async ({ page }) => {
      await addAccount(page, '元大證券')
      for (const name of others) await addAccount(page, name)
      await openAccount(page, '元大證券')
      await expectSelected(defaultSwitch(page), true)
      // force：開關可能是停用的，照樣按下去確認沒有作用
      await defaultSwitch(page).click({ force: true })
      await expectSelected(defaultSwitch(page), true)

      await finishEdit(page)
      await expectSettings(page)
      await page.reload()
      await expect(row(page, '元大證券')).toContainText('預設')
    })
  }
})

test.describe('AC5 美股帳戶與換匯點差', () => {
  test.beforeEach(async ({ page, devUrl, user: _user }) => {
    await openSettings(page, devUrl)
  })

  test('AC5 T14 新增美股帳戶時先帶入預設值，「設為預設帳戶」在費率欄位下方、是關', async ({ page }) => {
    await openAddPage(page, '美股')
    await expectFields(page, { 帳戶名稱: '', ...US_DEFAULTS })
    const hint = await page.getByText(SPREAD_HINT).boundingBox()
    const spread = await field(page, SPREAD).boundingBox()
    if (!hint || !spread) throw new Error('換匯點差或它的說明沒有顯示')
    expect(hint.y, '單位說明在換匯點差下方').toBeGreaterThanOrEqual(spread.y + spread.height)
    await expectSelected(choice(page, '複委託'), true)
    await expectSelected(choice(page, '台幣交割'), true)
    // 第一個帳戶儲存後會自動成為預設（T43），但新增頁的開關一開始仍是關
    await expectSelected(defaultSwitch(page), false)
    const toggle = await defaultSwitch(page).boundingBox()
    const note = await page.getByText('美股以美元記帳').boundingBox()
    if (!toggle || !note) throw new Error('「設為預設帳戶」或最下面的說明沒有顯示')
    expect(toggle.y, '「設為預設帳戶」在換匯點差下方').toBeGreaterThanOrEqual(spread.y + spread.height)
    expect(note.y, '最下面的說明在「設為預設帳戶」下方').toBeGreaterThan(toggle.y)
    await expect(field(page, '整股折扣（折）'), '美股沒有整股折扣').toHaveCount(0)
  })

  test('AC5 T15 可以設定換匯點差，存好後重新整理還在', async ({ page }) => {
    const values = { '手續費率（%）': '0.3', '最低手續費（美元）': '20', [SPREAD]: '0.05' }
    await addAccount(page, '永豐美股', { market: '美股', fields: values })
    await page.reload()
    const account = row(page, '永豐美股')
    await expect(account).toContainText('USD')
    await expect(account).toContainText('複委託')
    await expect(account).toContainText(/0\.3\s*%/)
    await expect(account).toContainText(/最低\s*US\$\s*20/)
    await expect(account).toContainText('台幣交割')

    await openAccount(page, '永豐美股')
    await expectFields(page, values)
    // 三個數字都可以是 0
    const zeros = { '手續費率（%）': '0', '最低手續費（美元）': '0', [SPREAD]: '0' }
    await fillFields(page, zeros)
    await finishEdit(page)
    await expectSettings(page)
    await openAccount(page, '永豐美股')
    await expectFields(page, zeros)
  })

  test('AC5 T16 選外幣交割時不顯示換匯點差，改回台幣交割時再出現', async ({ page }) => {
    await openAddPage(page, '美股')
    await fillFields(page, { 帳戶名稱: 'Firstrade' })
    await choice(page, '海外券商').click()
    // 藏起來的欄位就算內容不對，也不能擋住儲存
    await fillFields(page, { [SPREAD]: '-1' })
    await choice(page, '外幣交割').click()
    await expect(field(page, '換匯點差')).toHaveCount(0)
    await save(page)
    await expectSettings(page)
    await expect(row(page, 'Firstrade')).toContainText('海外券商')
    await expect(row(page, 'Firstrade')).toContainText('外幣交割')

    await openAccount(page, 'Firstrade')
    await expectSelected(choice(page, '外幣交割'), true)
    await expect(field(page, '換匯點差')).toHaveCount(0)
    await choice(page, '台幣交割').click()
    await expect(field(page, '換匯點差')).toBeVisible()
  })

  test('AC5 T17 美股的手續費率、最低手續費、換匯點差填負數或 3 位小數時不能儲存', async ({ page, devUrl }) => {
    await openAddPage(page, '美股')
    await fillFields(page, { 帳戶名稱: '永豐美股' })
    for (const label of Object.keys(US_DEFAULTS)) {
      await expectRejected(page, label, '-0.01', NEGATIVE)
      await expectRejected(page, label, '0.255')
    }
    await expectNothingSaved(page, devUrl)
  })

  test('AC5 T53 編輯時只把台幣交割改成外幣交割，可以儲存', async ({ page }) => {
    // 外幣交割的點差當 0：只儲存改過的欄位時，點差也要跟著改
    await addAccount(page, '永豐美股', { market: '美股', fields: { [SPREAD]: '0.05' } })
    await openAccount(page, '永豐美股')
    await choice(page, '外幣交割').click()
    await finishEdit(page)
    await expectSettings(page)

    await page.reload()
    await expect(row(page, '永豐美股')).toContainText('外幣交割')
    await openAccount(page, '永豐美股')
    await expectSelected(choice(page, '外幣交割'), true)
    await expect(field(page, '換匯點差')).toHaveCount(0)
  })

  /** 切成外幣交割，確認換匯點差不見了，再切回台幣交割 */
  async function switchToForeignAndBack(page: Page) {
    await choice(page, '外幣交割').click()
    await expect(field(page, SPREAD)).toHaveCount(0)
    await choice(page, '台幣交割').click()
    await expect(field(page, SPREAD)).toBeVisible()
  }

  for (const where of ['新增頁', '編輯頁'] as const) {
    test(`AC5 T60 ${where}的換匯點差填負數時只顯示錯誤文字，改正後說明再出現`, async ({ page }) => {
      if (where === '新增頁') {
        await openAddPage(page, '美股')
        await fillFields(page, { 帳戶名稱: '永豐美股' })
      } else {
        await addAccount(page, '永豐美股', { market: '美股' })
        await openAccount(page, '永豐美股')
      }
      const spread = field(page, SPREAD)
      const hint = page.getByText(SPREAD_HINT)
      await expect(hint).toBeVisible()
      expect((await textsBelow(spread)).join('\n'), '還沒有錯誤時顯示說明').toContain(SPREAD_HINT)

      await spread.fill('-1')
      await (where === '新增頁' ? save(page) : finishEdit(page))
      await expectFieldError(spread, NEGATIVE)
      await expect(hint, '有錯誤時不顯示說明').toBeHidden()

      await spread.fill('0.05')
      await expect(spread).not.toHaveAttribute('aria-invalid', 'true')
      await expect(hint, '改正後說明再出現').toBeVisible()
      const texts = await textsBelow(spread)
      expect(texts, '改正後只剩說明').toHaveLength(1)
      expect(texts[0]).toContain(SPREAD_HINT)
    })
  }

  test('AC5 T61 新增頁沒動過換匯點差，切成外幣交割再切回台幣交割，儲存後是 0.03', async ({ page, user }) => {
    await openAddPage(page, '美股')
    await fillFields(page, { 帳戶名稱: '永豐美股' })
    await switchToForeignAndBack(page)
    await expectFields(page, { [SPREAD]: '0.03' })

    await save(page)
    await expectSettings(page)
    await expectSavedSpread(user, '永豐美股', { settlement_currency: 'TWD', fx_spread: 0.03 })
  })

  test('AC5 T61 編輯存成外幣交割的帳戶，切成台幣交割時換匯點差填 0.03，儲存後是 0.03', async ({ page, user }) => {
    await addAccount(page, '永豐美股', { market: '美股', choices: ['外幣交割'] })
    await expectSavedSpread(user, '永豐美股', { settlement_currency: 'USD', fx_spread: 0 })

    await openAccount(page, '永豐美股')
    await choice(page, '台幣交割').click()
    await expectFields(page, { [SPREAD]: '0.03' })

    await finishEdit(page)
    await expectSettings(page)
    await expectSavedSpread(user, '永豐美股', { settlement_currency: 'TWD', fx_spread: 0.03 })
  })

  for (const value of ['0.05', '0']) {
    test(`AC5 T62 新增頁的換匯點差填 ${value}，切成外幣交割再切回台幣交割，仍是 ${value}`, async ({ page, user }) => {
      await openAddPage(page, '美股')
      await fillFields(page, { 帳戶名稱: '永豐美股', [SPREAD]: value })
      await switchToForeignAndBack(page)
      await expectFields(page, { [SPREAD]: value })

      await save(page)
      await expectSettings(page)
      await expectSavedSpread(user, '永豐美股', { settlement_currency: 'TWD', fx_spread: Number(value) })
    })

    test(`AC5 T62 編輯頁的換匯點差存的是 ${value}，切成外幣交割再切回台幣交割，仍是 ${value}`, async ({ page, user }) => {
      await addAccount(page, '永豐美股', { market: '美股', fields: { [SPREAD]: value } })
      await openAccount(page, '永豐美股')
      await switchToForeignAndBack(page)
      await expectFields(page, { [SPREAD]: value })

      await finishEdit(page)
      await expectSettings(page)
      await expectSavedSpread(user, '永豐美股', { settlement_currency: 'TWD', fx_spread: Number(value) })
    })

    test(`AC5 T62 編輯頁的換匯點差改填 ${value}，切成外幣交割再切回台幣交割，仍是 ${value}`, async ({ page, user }) => {
      // 存的值和改填的、預設的都不同，才分得出保留的是哪一個
      await addAccount(page, '永豐美股', { market: '美股', fields: { [SPREAD]: '0.08' } })
      await openAccount(page, '永豐美股')
      await fillFields(page, { [SPREAD]: value })
      await switchToForeignAndBack(page)
      await expectFields(page, { [SPREAD]: value })

      await finishEdit(page)
      await expectSettings(page)
      await expectSavedSpread(user, '永豐美股', { settlement_currency: 'TWD', fx_spread: Number(value) })
    })
  }

  for (const where of ['新增頁', '編輯頁'] as const) {
    test(`AC5 T63 ${where}的換匯點差清空後，切成外幣交割再切回台幣交割，顯示 0.03`, async ({ page, user }) => {
      if (where === '新增頁') {
        await openAddPage(page, '美股')
        await fillFields(page, { 帳戶名稱: '永豐美股' })
      } else {
        await addAccount(page, '永豐美股', { market: '美股', fields: { [SPREAD]: '0.05' } })
        await openAccount(page, '永豐美股')
      }
      await fillFields(page, { [SPREAD]: '' })
      await switchToForeignAndBack(page)
      await expectFields(page, { [SPREAD]: '0.03' })

      await (where === '新增頁' ? save(page) : finishEdit(page))
      await expectSettings(page)
      await expectSavedSpread(user, '永豐美股', { settlement_currency: 'TWD', fx_spread: 0.03 })
    })
  }
})

test.describe('AC6 帳戶名稱', () => {
  test.beforeEach(async ({ page, devUrl, user: _user }) => {
    await openSettings(page, devUrl)
  })

  for (const [how, name] of [
    ['空白', ''],
    ['只有空白字元', '   '],
  ] as const) {
    test(`AC6 T18 名稱${how}時顯示「請輸入帳戶名稱」，不會儲存`, async ({ page, devUrl }) => {
      await openAddPage(page)
      await fillFields(page, { 帳戶名稱: name })
      await save(page)
      await expectFieldError(field(page, '帳戶名稱'), '請輸入帳戶名稱')
      await expectNothingSaved(page, devUrl)
    })
  }

  test('AC6 T19 名稱 21 字時不能儲存，20 字可以', async ({ page }) => {
    const longest = '一二三四五六七八九十'.repeat(2)
    await openAddPage(page)
    await fillFields(page, { 帳戶名稱: `${longest}多` })
    await save(page)
    await expectFieldError(field(page, '帳戶名稱'), '帳戶名稱最多 20 字')
    await expect(page.getByRole('heading', { name: '新增券商帳戶', exact: true })).toBeVisible()

    await fillFields(page, { 帳戶名稱: longest })
    await save(page)
    await expectSettings(page)
    await openAccount(page, longest)
  })

  for (const [market, existing] of [
    ['台股', '台股'],
    ['美股', '台股'],
    ['台股', '美股'],
  ] as const) {
    test(`AC6 T20 新增${market}帳戶時，名稱和已有的${existing}帳戶相同就不能儲存`, async ({ page, devUrl }) => {
      await addAccount(page, '元大證券', { market: existing })
      await openAddPage(page, market)
      await fillFields(page, { 帳戶名稱: '元大證券' })
      await save(page)
      await expectFieldError(field(page, '帳戶名稱'), DUPLICATE_NAME)
      await expect(field(page, '帳戶名稱'), '內容保留').toHaveValue('元大證券')

      await openSettings(page, devUrl)
      await expect(row(page, '元大證券')).toHaveCount(1)
    })
  }

  test('AC6 T21 編輯時名稱重複、空白、21 字，或折扣超過 10，都不能儲存', async ({ page, devUrl }) => {
    await addAccount(page, '元大證券')
    await addAccount(page, '國泰證券')
    for (const [label, value, message] of [
      ['帳戶名稱', '元大證券', DUPLICATE_NAME],
      ['帳戶名稱', '', '請輸入帳戶名稱'],
      ['帳戶名稱', '一二三四五六七八九十'.repeat(2) + '多', '帳戶名稱最多 20 字'],
      ['整股折扣（折）', '10.1', '折數最多 10 折'],
    ] as const) {
      await test.step(`${label}填「${value}」`, async () => {
        await openAccount(page, '國泰證券')
        await fillFields(page, { [label]: value })
        await finishEdit(page)
        await expectFieldError(field(page, label), message)
        await expect(page.getByRole('heading', { name: '券商帳戶', exact: true }), '留在編輯頁').toBeVisible()

        // 重新打開設定頁，兩個帳戶都沒有變
        await openSettings(page, devUrl)
        await expect(row(page, '元大證券')).toHaveCount(1)
        await expect(row(page, '國泰證券')).toHaveCount(1)
        await expect(row(page, '國泰證券')).toContainText(/整股\s*6\s*折/)
      })
    }
  })

  test('AC6 T22 不同使用者可以用相同的名稱，也看不到對方的帳戶', async ({ page, devUrl, user }) => {
    await addAccount(page, '元大證券')

    // 把剛才的帳戶轉給另一個使用者，等於「別人已經有同名的帳戶」
    const other = await user.admin.auth.admin.createUser({
      email: `other-${crypto.randomUUID()}@example.com`,
      email_confirm: true,
    })
    if (other.error) throw new Error(`無法建立另一個使用者：${other.error.message}`)
    const otherId = other.data.user.id
    try {
      const moved = await user.admin.from('broker_accounts').update({ user_id: otherId }).eq('user_id', user.id).select('id')
      if (moved.error) throw new Error(`無法轉移帳戶：${moved.error.message}`)
      expect(moved.data).toHaveLength(1)

      await openSettings(page, devUrl)
      await expect(page.getByText(EMPTY_TITLE, { exact: true }), '看不到對方的帳戶').toBeVisible()
      await addAccount(page, '元大證券')
      await expect(row(page, '元大證券')).toHaveCount(1)
    } finally {
      const deleted = await user.admin.auth.admin.deleteUser(otherId)
      expect(deleted.error, `另一個使用者 ${otherId} 要刪除成功`).toBeNull()
    }
  })

  test('AC6 T37 名稱去掉前後空白後和已有的相同，不能儲存', async ({ page, devUrl }) => {
    await addAccount(page, '元大證券')
    await openAddPage(page)
    await fillFields(page, { 帳戶名稱: '  元大證券  ' })
    await save(page)
    await expectFieldError(field(page, '帳戶名稱'), DUPLICATE_NAME)

    await openSettings(page, devUrl)
    await expect(row(page, '元大證券')).toHaveCount(1)
  })

  test('AC6 T38 名稱只有大小寫不同時，可以儲存', async ({ page }) => {
    await addAccount(page, 'Firstrade')
    await addAccount(page, 'FIRSTRADE')
    await expect(row(page, 'Firstrade')).toHaveCount(1)
    await expect(row(page, 'FIRSTRADE')).toHaveCount(1)
  })
})

test.describe('AC7 刪除帳戶', () => {
  test.beforeEach(async ({ page, devUrl, user: _user }) => {
    await openSettings(page, devUrl)
  })

  test('AC7 T23 刪除前先跳確認視窗，按「取消」不刪除，按「刪除」才刪除並顯示「已刪除帳戶」', async ({ page }) => {
    await addAccount(page, '元大證券')
    await addAccount(page, '國泰證券')
    await openAccount(page, '國泰證券')

    await action(page, '刪除這個帳戶').click()
    await expect(confirmDialog(page)).toBeVisible()
    await expect(
      confirmDialog(page).getByText('帳戶刪除後無法復原。這個帳戶沒有交易紀錄，不影響其他資料。', { exact: true }),
    ).toBeVisible()
    await action(confirmDialog(page), '取消').click()
    await expect(confirmDialog(page)).toBeHidden()
    await page.reload()
    await expect(field(page, '帳戶名稱'), '取消後帳戶還在').toHaveValue('國泰證券')

    await action(page, '刪除這個帳戶').click()
    await action(confirmDialog(page), '刪除').click()
    await expect(toast(page, '已刪除帳戶')).toBeVisible()
    await expectSettings(page)
    await page.reload()
    await expect(row(page, '元大證券')).toBeVisible()
    await expect(row(page, '國泰證券'), '重新整理後也沒有').toHaveCount(0)
  })

  for (const [market, kind, isDefault] of [
    ['台股', '交易', false],
    ['台股', '交易', true],
    ['台股', '股利', false],
    ['美股', '交易', false],
    ['美股', '交易', true],
  ] as const) {
    const title = kind === '交易' ? '有交易紀錄（已經全部賣出）' : '只有股利紀錄'
    test(`AC7 T24 ${title}的${market}${isDefault ? '預設' : ''}帳戶不顯示刪除，改顯示說明`, async ({ page, addRecord }) => {
      // 每個市場的第一個帳戶會自動成為預設、不能刪除，所以沒有紀錄的帳戶用第三個來比對
      await addAccount(page, '元大證券', { market })
      await addAccount(page, '國泰證券', { market, isDefault })
      await addAccount(page, '富邦證券', { market })
      await addRecord('國泰證券', kind, market)
      await page.reload()

      await openAccount(page, '國泰證券')
      await expect(page.getByText(USED_NOTE, { exact: true })).toBeVisible()
      await expect(action(page, '刪除這個帳戶')).toHaveCount(0)

      // 另一個沒有紀錄的帳戶不受影響
      await finishEdit(page)
      await openAccount(page, '富邦證券')
      await expect(action(page, '刪除這個帳戶')).toBeVisible()
      await expect(page.getByText(USED_NOTE, { exact: true })).toHaveCount(0)
    })
  }

  test('AC7 T25 台股只剩一個帳戶時不顯示刪除，也沒有說明，有美股帳戶也一樣', async ({ page }) => {
    await addAccount(page, '元大證券')
    await addAccount(page, '國泰證券')
    await addAccount(page, '永豐美股', { market: '美股' })
    await deleteAccount(page, '國泰證券')

    await openAccount(page, '元大證券')
    await expectCannotDelete(page, '元大證券')
    await expect(page.getByText(/刪除/), '沒有任何和刪除有關的說明').toHaveCount(0)
  })

  test('AC7 T26 美股帳戶只有一個時，是預設也可以刪除', async ({ page }) => {
    await addAccount(page, '永豐美股', { market: '美股' })
    await expect(row(page, '永豐美股')).toContainText('預設')
    await deleteAccount(page, '永豐美股')
    await page.reload()
    await expect(page.getByText(EMPTY_TITLE, { exact: true })).toBeVisible()
  })

  test('AC7 T48 美股有多個帳戶時預設帳戶不顯示刪除，改設另一個為預設後可以刪，剩一個時也可以刪', async ({ page }) => {
    // 有台股帳戶也一樣：「只剩一個」只算美股
    await addAccount(page, '元大證券')
    await addAccount(page, '永豐美股', { market: '美股' })
    await addAccount(page, '國泰美股', { market: '美股' })

    await test.step('預設帳戶不顯示刪除，也沒有另外的說明', async () => {
      await openAccount(page, '永豐美股')
      await expectCannotDelete(page, '永豐美股')
      await expectSelected(defaultSwitch(page), true)
      await expect(page.getByText(/刪除/), '沒有任何和刪除有關的說明').toHaveCount(0)
      await finishEdit(page)
      await expectSettings(page)
    })

    await test.step('把另一個帳戶設為預設，換它不顯示刪除', async () => {
      await makeDefault(page, '國泰美股')
      await openAccount(page, '國泰美股')
      await expectCannotDelete(page, '國泰美股')
      await finishEdit(page)
      await expectSettings(page)
    })

    await test.step('原本的預設帳戶可以刪除，預設不變', async () => {
      await deleteAccount(page, '永豐美股')
      await page.reload()
      await expect(row(page, '國泰美股')).toContainText('預設')
    })

    await test.step('美股只剩一個時，是預設也可以刪除', async () => {
      await deleteAccount(page, '國泰美股')
      await page.reload()
      await expect(row(page, '元大證券')).toContainText('預設')
      await expect(row(page, '國泰美股')).toHaveCount(0)
    })
  })

  test('AC7 T49 美股只剩一個帳戶但有交易紀錄時，不顯示刪除，改顯示說明', async ({ page, addRecord }) => {
    await addAccount(page, '永豐美股', { market: '美股' })
    await addRecord('永豐美股', '交易', '美股')
    await page.reload()

    await openAccount(page, '永豐美股')
    await expect(page.getByText(USED_NOTE, { exact: true })).toBeVisible()
    await expect(action(page, '刪除這個帳戶')).toHaveCount(0)
  })

  test('AC7 T27 打開編輯頁之後才有交易紀錄，按刪除會顯示「無法刪除帳戶」，帳戶還在', async ({ page, devUrl, addRecord }) => {
    await addAccount(page, '元大證券')
    await addAccount(page, '國泰證券')
    await openAccount(page, '國泰證券')
    await expect(action(page, '刪除這個帳戶')).toBeVisible()
    await addRecord('國泰證券', '交易')

    await action(page, '刪除這個帳戶').click()
    await action(confirmDialog(page), '刪除').click()
    await expect(toast(page, '無法刪除帳戶')).toBeVisible()
    await expect(toast(page, '請稍後再試')).toBeVisible()
    await openSettings(page, devUrl)
    await expect(row(page, '國泰證券')).toBeVisible()
  })

  test('AC7 T42 開已刪除帳戶的編輯網址，會回設定頁', async ({ page }) => {
    await addAccount(page, '元大證券')
    await addAccount(page, '國泰證券')
    await openAccount(page, '國泰證券')
    const editUrl = page.url()
    expect(editUrl, '編輯頁有自己的網址').not.toMatch(SETTINGS_URL)
    await page.goBack()
    await expectSettings(page)
    await deleteAccount(page, '國泰證券')

    await page.goto(editUrl)
    await expectSettings(page, REDIRECT_TIMEOUT)
    await expect(row(page, '元大證券')).toBeVisible()
  })
})

test.describe('AC8 設定頁的券商帳戶卡', () => {
  test.beforeEach(async ({ page, devUrl, user: _user }) => {
    await openSettings(page, devUrl)
  })

  test('AC8 T28 還沒有帳戶時顯示說明，按「新增券商帳戶」可以新增', async ({ page }) => {
    // 共用元件 StateBox 的「沒有資料」卡是 role="status"；只在這張卡裡找按鈕，不會找到右上的「＋新增」
    const emptyCard = page.getByRole('status').filter({ has: page.getByText(EMPTY_TITLE, { exact: true }) })
    await expect(emptyCard).toBeVisible()
    await expect(
      emptyCard.getByText('新增你在用的券商並設定手續費，之後記錄交易會自動帶入。', { exact: true }),
    ).toBeVisible()
    await action(emptyCard, '新增券商帳戶').click()
    await expect(page.getByRole('heading', { name: '新增券商帳戶', exact: true })).toBeVisible()
  })

  test('AC8 T29 讀取中顯示載入中，讀完才顯示清單', async ({ page }) => {
    await addAccount(page, '元大證券')
    let release = () => {}
    const released = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route('**/rest/v1/broker_accounts*', async (route) => {
      if (route.request().method() === 'GET') await released
      await route.fallback()
    })

    await page.reload()
    await expect(page.getByText('載入中…', { exact: true })).toBeAttached({ timeout: 30_000 })
    await expect(row(page, '元大證券')).toHaveCount(0)
    await expect(page.getByText(EMPTY_TITLE, { exact: true }), '還沒讀完不能說沒有帳戶').toHaveCount(0)

    release()
    await expect(row(page, '元大證券')).toBeVisible()
    await expect(page.getByText('載入中…', { exact: true })).toHaveCount(0)
  })

  test('AC8 T30 載入失敗時顯示「無法載入資料」，按「重試」成功後看到清單', async ({ page }) => {
    await addAccount(page, '元大證券')
    const url = '**/rest/v1/broker_accounts*'
    await page.route(url, (route) =>
      route.request().method() === 'GET'
        ? route.fulfill({
            status: 500,
            headers: { 'access-control-allow-origin': '*' },
            json: { message: '測試用的錯誤' },
          })
        : route.fallback(),
    )

    await page.reload()
    await expect(page.getByText('無法載入資料', { exact: true })).toBeVisible({ timeout: LOAD_ERROR_TIMEOUT })
    await expect(page.getByText(EMPTY_TITLE, { exact: true }), '失敗不能說沒有帳戶').toHaveCount(0)

    await page.unroute(url)
    await action(page, '重試').click()
    await expect(row(page, '元大證券')).toBeVisible()
    await expect(page.getByText('無法載入資料', { exact: true })).toHaveCount(0)
  })

  test('AC8 T31 登出後不顯示券商帳戶卡', async ({ page }) => {
    // 先確認登入時有這張卡，否則「不顯示」在還沒實作時也會通過
    await addAccount(page, '元大證券')
    await expect(page.getByText('券商帳戶與手續費', { exact: true })).toBeVisible()

    await page.getByRole('button', { name: '登出', exact: true }).click()
    await expect(page.getByRole('button', { name: '使用 Google 帳戶登入' })).toBeVisible()
    await expect(page.getByText('券商帳戶與手續費', { exact: true })).toHaveCount(0)
    await expect(page.getByText('元大證券')).toHaveCount(0)
    await expect(page.getByText(/還沒有券商帳戶|無法載入資料|載入中/)).toHaveCount(0)
  })

  test('AC8 T32 帳戶分成台股、美股兩組，卡片最下面有費率說明', async ({ page }) => {
    await addAccount(page, '永豐美股', { market: '美股' })
    await addAccount(page, '元大證券')
    const main = page.getByRole('main')
    const topOf = async (target: Locator) => {
      await expect(target).toBeVisible()
      return (await target.boundingBox())?.y ?? NaN
    }
    const tops = [
      await topOf(main.getByText('券商帳戶與手續費', { exact: true })),
      await topOf(main.getByText('台股', { exact: true })),
      await topOf(row(page, '元大證券')),
      await topOf(main.getByText('美股', { exact: true })),
      await topOf(row(page, '永豐美股')),
      await topOf(main.getByText(CARD_NOTE, { exact: true })),
    ]
    expect(tops, '由上到下：卡片標題、台股、台股帳戶、美股、美股帳戶、說明').toEqual([...tops].sort((a, b) => a - b))
  })

  test('AC8 T39 清單依新增時間排列，舊的在前，編輯過也不改變順序', async ({ page }) => {
    const names = ['富邦證券', '國泰證券', '元大證券']
    for (const name of names) await addAccount(page, name)
    await openAccount(page, '富邦證券')
    await fillFields(page, { '整股折扣（折）': '3.5' })
    await finishEdit(page)
    await expectSettings(page)

    await page.reload()
    await expect(row(page, '富邦證券')).toContainText(/整股\s*3\.5\s*折/)
    await expect(row(page, '整股')).toContainText(names)
  })

  for (const [market, other] of [
    ['台股', '美股'],
    ['美股', '台股'],
  ] as const) {
    test(`AC8 T40 只有${market}帳戶時，不顯示「${other}」標題`, async ({ page }) => {
      await addAccount(page, '元大證券', { market })
      const main = page.getByRole('main')
      await expect(main.getByText(market, { exact: true })).toBeVisible()
      await expect(main.getByText(other, { exact: true })).toHaveCount(0)
    })
  }

  test('AC8 T41 未登入直接開新增、編輯網址，會回設定頁', async ({ page, devUrl }) => {
    // 登入時從畫面走到新增頁、編輯頁，記下網址
    await openAddPage(page)
    const addUrl = page.url()
    expect(addUrl, '新增頁有自己的網址').not.toMatch(SETTINGS_URL)
    await openSettings(page, devUrl)
    await addAccount(page, '元大證券')
    await openAccount(page, '元大證券')
    const editUrl = page.url()
    expect(editUrl, '編輯頁有自己的網址').not.toMatch(SETTINGS_URL)

    await openSettings(page, devUrl)
    await page.getByRole('button', { name: '登出', exact: true }).click()
    await expect(page.getByRole('button', { name: '使用 Google 帳戶登入' })).toBeVisible()

    for (const url of [addUrl, editUrl]) {
      await page.goto(url)
      await expectSettings(page, REDIRECT_TIMEOUT)
      await expect(page.getByRole('button', { name: '使用 Google 帳戶登入' })).toBeVisible()
      await expect(row(page, '元大證券')).toHaveCount(0)
    }
  })
})

// page 是先打開編輯頁的裝置（手機），other 是之後才改資料的裝置（電腦）
// T50～T52、T57：手機沒有重新讀取就儲存（Q23、Q24）；T54～T56、T58、T59、T64：手機切走再切回來，重新讀取後的畫面（Q25、Q28）
test.describe('AC9 編輯時只儲存有改過的欄位', () => {
  test.beforeEach(async ({ page, devUrl, user: _user }) => {
    await openSettings(page, devUrl)
  })

  for (const market of ['台股', '美股'] as const) {
    test(`AC9 T50 編輯${market}預設帳戶時，別的分頁換了預設，改名稱後儲存不會把預設改回來`, async ({ page, devUrl }) => {
      await addAccount(page, '元大證券', { market })
      await addAccount(page, '國泰證券', { market })
      await openAccount(page, '元大證券')
      await expectSelected(defaultSwitch(page), true)

      const other = await openOtherTab(page, devUrl)
      await makeDefault(other, '國泰證券')

      await fillFields(page, { 帳戶名稱: '富邦證券' })
      await finishEdit(page)
      await expectSettings(page)

      await page.reload()
      await expect(row(page, '國泰證券'), '別的分頁設的預設還在').toContainText('預設')
      await expect(row(page, '富邦證券'), '名稱已更新').toBeVisible()
      await expect(row(page, '富邦證券')).not.toContainText('預設')
      await expect(row(page, '元大證券')).toHaveCount(0)
    })
  }

  for (const [market, label, value] of [
    ['台股', '整股折扣（折）', '3.5'],
    ['美股', '手續費率（%）', '0.3'],
  ] as const) {
    test(`AC9 T51 編輯${market}帳戶時，別的分頁改了${label}，改名稱後儲存兩邊的修改都在`, async ({ page, devUrl }) => {
      await addAccount(page, '元大證券', { market })
      await openAccount(page, '元大證券')

      const other = await openOtherTab(page, devUrl)
      await openAccount(other, '元大證券')
      await fillFields(other, { [label]: value })
      await finishEdit(other)
      await expectSettings(other)

      await fillFields(page, { 帳戶名稱: '富邦證券' })
      await finishEdit(page)
      await expectSettings(page)

      await page.reload()
      await openAccount(page, '富邦證券')
      await expectFields(page, { [label]: value })
    })
  }

  test('AC9 T52 沒改任何欄位按「完成」，回設定頁並顯示「已更新券商帳戶」，別的分頁的修改還在', async ({ page, devUrl }) => {
    await addAccount(page, '元大證券')
    await addAccount(page, '國泰證券')
    await openAccount(page, '元大證券')

    const other = await openOtherTab(page, devUrl)
    await makeDefault(other, '國泰證券')

    await finishEdit(page)
    await expect(toast(page, '已更新券商帳戶')).toBeVisible()
    await expectSettings(page)
    await page.reload()
    await expect(row(page, '國泰證券')).toContainText('預設')
    await expect(row(page, '元大證券')).toBeVisible()
    await expect(row(page, '元大證券')).not.toContainText('預設')
  })

  for (const market of ['台股', '美股'] as const) {
    test(`AC9 T54 編輯${market}預設帳戶時，別的分頁換了預設，切回來後開關變成關、可以刪除，再打開就設回預設`, async ({ page, devUrl }) => {
      await addAccount(page, '元大證券', { market })
      await addAccount(page, '國泰證券', { market })
      await openAccount(page, '元大證券')
      await expectSelected(defaultSwitch(page), true)
      await expect(page.getByText(DEFAULT_HINT)).toBeVisible()
      await expect(action(page, '刪除這個帳戶')).toHaveCount(0)

      const other = await openOtherTab(page, devUrl)
      await makeDefault(other, '國泰證券')
      await leaveAndReturn(page)

      await expect(page.getByText(DEFAULT_HINT), '不再顯示更換說明').toHaveCount(0)
      await expect(action(page, '刪除這個帳戶'), '出現刪除').toBeVisible()
      await expectSelected(defaultSwitch(page), false)

      await defaultSwitch(page).click()
      await expectSelected(defaultSwitch(page), true)
      await finishEdit(page)
      await expectSettings(page)
      await page.reload()
      await expect(row(page, '元大證券'), '設回預設').toContainText('預設')
      await expect(row(page, '國泰證券')).toBeVisible()
      await expect(row(page, '國泰證券')).not.toContainText('預設')
    })
  }

  for (const [market, label, value, option] of [
    ['台股', '整股折扣（折）', '3', '月底退'],
    ['美股', '手續費率（%）', '0.3', '海外券商'],
  ] as const) {
    test(`AC9 T55 編輯${market}帳戶時，別的分頁改了${label}和${option}，切回來後沒動過的欄位跟著更新`, async ({ page, devUrl }) => {
      await addAccount(page, '元大證券', { market })
      await openAccount(page, '元大證券')

      const other = await openOtherTab(page, devUrl)
      await editAccount(other, '元大證券', { choices: [option], fields: { 帳戶名稱: '富邦證券', [label]: value } })
      await leaveAndReturn(page)

      const latest = { 帳戶名稱: '富邦證券', [label]: value }
      await expectFields(page, latest)
      await expectSelected(choice(page, option), true)

      await finishEdit(page)
      await expectSettings(page)
      await page.reload()
      await openAccount(page, '富邦證券')
      await expectFields(page, latest)
      await expectSelected(choice(page, option), true)
    })
  }

  for (const { market, label, mine, theirs, untouched } of [
    { market: '台股', label: '整股折扣（折）', mine: '5', theirs: '3', untouched: { '整股最低手續費（元）': '28' } },
    { market: '美股', label: '手續費率（%）', mine: '0.2', theirs: '0.3', untouched: { '最低手續費（美元）': '10' } },
  ] as const) {
    test(`AC9 T56 編輯${market}帳戶時改了${label}，別的分頁也改了，切回來後保留自己改的，其他欄位跟著更新`, async ({ page, devUrl }) => {
      await addAccount(page, '元大證券', { market })
      await openAccount(page, '元大證券')
      await fillFields(page, { [label]: mine })

      const other = await openOtherTab(page, devUrl)
      await editAccount(other, '元大證券', { fields: { [label]: theirs, ...untouched } })
      await leaveAndReturn(page)

      // 先等沒動過的欄位更新，才知道畫面已經換成最新資料
      await expectFields(page, untouched)
      await expectFields(page, { [label]: mine })

      await finishEdit(page)
      await expectSettings(page)
      await page.reload()
      await openAccount(page, '元大證券')
      await expectFields(page, { ...untouched, [label]: mine })
    })
  }

  test('AC9 T57 編輯台幣交割的帳戶時，別的分頁改成外幣交割，只改換匯點差後儲存，變回台幣交割與新的點差', async ({ page, devUrl }) => {
    await addAccount(page, '永豐美股', { market: '美股' })
    await openAccount(page, '永豐美股')

    const other = await openOtherTab(page, devUrl)
    await editAccount(other, '永豐美股', { choices: ['外幣交割'] })
    await expect(row(other, '永豐美股')).toContainText('外幣交割')

    await fillFields(page, { [SPREAD]: '0.08' })
    await finishEdit(page)
    await expectSettings(page)
    await page.reload()
    await expect(row(page, '永豐美股')).toContainText('台幣交割')
    await openAccount(page, '永豐美股')
    await expectSelected(choice(page, '台幣交割'), true)
    await expectFields(page, { [SPREAD]: '0.08' })
  })

  for (const { touched, start, mine, theirs } of [
    {
      touched: '換匯點差',
      start: '台幣交割',
      mine: (page: Page) => fillFields(page, { [SPREAD]: '0.08' }),
      theirs: { choices: ['外幣交割'], fields: {} },
    },
    {
      touched: '交割幣別',
      start: '外幣交割',
      mine: (page: Page) => choice(page, '台幣交割').click(),
      theirs: { choices: ['台幣交割'], fields: { [SPREAD]: '0.05' } },
    },
  ]) {
    test(`AC9 T58 編輯美股帳戶時只動過${touched}，別的分頁改了交割幣別，切回來後交割幣別和點差都保留`, async ({ page, devUrl }) => {
      await addAccount(page, '永豐美股', { market: '美股', choices: [start] })
      await openAccount(page, '永豐美股')
      await mine(page)
      const spread = await field(page, SPREAD).inputValue()

      const other = await openOtherTab(page, devUrl)
      const untouched = { '手續費率（%）': '0.3' }
      await editAccount(other, '永豐美股', { ...theirs, fields: { ...theirs.fields, ...untouched } })
      await leaveAndReturn(page)

      // 先等沒動過的欄位更新，才知道畫面已經換成最新資料
      await expectFields(page, untouched)
      await expectSelected(choice(page, '台幣交割'), true)
      await expectFields(page, { [SPREAD]: spread })

      await finishEdit(page)
      await expectSettings(page)
      await page.reload()
      await openAccount(page, '永豐美股')
      await expectSelected(choice(page, '台幣交割'), true)
      await expectFields(page, { ...untouched, [SPREAD]: spread })
    })
  }

  test('AC9 T59 編輯美股帳戶時沒動過交割幣別和換匯點差，別的分頁改了，切回來後兩個一起更新', async ({ page, devUrl }) => {
    await addAccount(page, '永豐美股', { market: '美股' })
    await openAccount(page, '永豐美股')
    const other = await openOtherTab(page, devUrl)

    await editAccount(other, '永豐美股', { choices: ['外幣交割'] })
    await leaveAndReturn(page)
    await expectSelected(choice(page, '外幣交割'), true)
    await expect(field(page, SPREAD)).toHaveCount(0)

    await editAccount(other, '永豐美股', { choices: ['台幣交割'], fields: { [SPREAD]: '0.05' } })
    await leaveAndReturn(page)
    await expectSelected(choice(page, '台幣交割'), true)
    await expectFields(page, { [SPREAD]: '0.05' })
  })

  test('AC9 T64 編輯美股帳戶時沒動過交割幣別和換匯點差，別的分頁改成外幣交割，切回來後切成台幣交割，換匯點差填 0.03', async ({ page, devUrl, user }) => {
    await addAccount(page, '永豐美股', { market: '美股', fields: { [SPREAD]: '0.05' } })
    await openAccount(page, '永豐美股')
    const other = await openOtherTab(page, devUrl)

    await editAccount(other, '永豐美股', { choices: ['外幣交割'] })
    await leaveAndReturn(page)
    await expectSelected(choice(page, '外幣交割'), true)
    await expect(field(page, SPREAD)).toHaveCount(0)

    await choice(page, '台幣交割').click()
    await expectFields(page, { [SPREAD]: '0.03' })
    await finishEdit(page)
    await expectSettings(page)
    await expectSavedSpread(user, '永豐美股', { settlement_currency: 'TWD', fx_spread: 0.03 })
  })
})
