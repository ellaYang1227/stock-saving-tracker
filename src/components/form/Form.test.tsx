import { render, screen } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { Form } from '@/components/form/Form'
import { TextField } from '@/components/form/TextField'
import { useZodForm } from '@/components/form/useZodForm'
import { ToastProvider } from '@/components/toast/ToastProvider'
import { ToastViewport } from '@/components/toast/ToastViewport'
import { useToast } from '@/components/toast/useToast'
import { ExplainedSubmitError, FieldSubmitError } from '@/lib/submitError'

const schema = z.object({ name: z.string().trim().min(1, '請輸入名稱') })

type NameFormProps = {
  onSubmit: (values: z.infer<typeof schema>) => Promise<void>
  showErrorInForm?: boolean
  onCancel?: () => void
  title?: string
  hint?: string
  submitPlacement?: 'bottom' | 'header'
}

function NameForm({ hint, ...props }: NameFormProps) {
  const form = useZodForm(schema, { name: '' })
  return (
    <Form form={form} submitLabel="儲存" {...props}>
      <TextField name="name" label="名稱" required hint={hint} />
    </Form>
  )
}

function renderForm(onSubmit: NameFormProps['onSubmit'], options: Omit<NameFormProps, 'onSubmit'> = {}) {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <NameForm onSubmit={onSubmit} {...options} />
        <ToastViewport />
      </ToastProvider>
    </MemoryRouter>,
  )
}

describe('共用表單', () => {
  it('欄位沒填時不送出，錯誤顯示在欄位下方並聚焦', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn(() => Promise.resolve())
    renderForm(onSubmit)
    await user.click(screen.getByRole('button', { name: '儲存' }))

    const field = screen.getByRole('textbox', { name: /名稱/ })
    expect(onSubmit).not.toHaveBeenCalled()
    expect(field).toHaveAccessibleDescription('請輸入名稱')
    // 設計規範：欄位錯誤只有文字，不加圖示
    expect(screen.getByText('請輸入名稱').querySelector('svg')).toBeNull()
    await vi.waitFor(() => expect(field).toHaveFocus())
  })

  it('有說明的欄位：有錯誤時只顯示並關聯錯誤，錯誤消失後說明再出現', async () => {
    const user = userEvent.setup()
    renderForm(() => Promise.resolve(), { hint: '最多 20 字' })
    const field = screen.getByRole('textbox', { name: /名稱/ })
    const expectOnly = (shown: string, hidden: string) => {
      expect(screen.queryByText(hidden)).not.toBeInTheDocument()
      expect(field).toHaveAttribute('aria-describedby', screen.getByText(shown).id)
    }
    expectOnly('最多 20 字', '請輸入名稱')

    await user.click(field)
    await user.tab()
    await screen.findByText('請輸入名稱')
    expectOnly('請輸入名稱', '最多 20 字')

    await user.type(field, '台')
    await screen.findByText('最多 20 字')
    expectOnly('最多 20 字', '請輸入名稱')
  })

  it('在欄位按 Enter 會送出，送出中再按不會重複送出', async () => {
    const user = userEvent.setup()
    let finish = () => {}
    const onSubmit = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    renderForm(onSubmit)
    await user.type(screen.getByRole('textbox', { name: /名稱/ }), '台積電{Enter}')
    await user.click(screen.getByRole('button', { name: /儲存/ }))

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledWith({ name: '台積電' })
    finish()
  })

  it('後端擋下的欄位錯誤顯示在欄位下方', async () => {
    const user = userEvent.setup()
    renderForm(() => Promise.reject(new FieldSubmitError([{ name: 'name', message: '名稱已存在' }])))
    await user.type(screen.getByRole('textbox', { name: /名稱/ }), '台積電')
    await user.click(screen.getByRole('button', { name: '儲存' }))

    expect(await screen.findByText('名稱已存在')).toBeInTheDocument()
  })

  it('其他錯誤顯示錯誤提示卡，填的內容保留', async () => {
    const user = userEvent.setup()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    renderForm(() => Promise.reject(new Error('network')))
    const field = screen.getByRole('textbox', { name: /名稱/ })
    await user.type(field, '台積電')
    await user.click(screen.getByRole('button', { name: '儲存' }))

    expect(await screen.findByText('無法儲存')).toBeInTheDocument()
    expect(field).toHaveValue('台積電')
  })
})

describe('再次儲存失敗的提示卡', () => {
  const NETWORK = '網路不穩或伺服器暫時沒有回應。你填的內容都還在，請再按一次儲存。'
  const cardTitles = () => screen.queryAllByText(/./, { selector: 'b' }).map((node) => node.textContent)

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  function OtherToast() {
    const { show } = useToast()
    return (
      <button type="button" onClick={() => show({ kind: 'err', title: '登入沒有完成' })}>
        其他提示
      </button>
    )
  }

  /** 兩個表單和其他來源共用提示卡；第一個表單照 errors 的順序失敗 */
  async function setup(...errors: Error[]) {
    const user = userEvent.setup()
    const onSubmit = vi.fn<NameFormProps['onSubmit']>()
    for (const error of errors) onSubmit.mockRejectedValueOnce(error)
    render(
      <MemoryRouter>
        <ToastProvider>
          <NameForm onSubmit={onSubmit} />
          <NameForm onSubmit={() => Promise.reject(new Error('network'))} />
          <OtherToast />
          <ToastViewport />
        </ToastProvider>
      </MemoryRouter>,
    )
    for (const field of screen.getAllByRole('textbox', { name: /名稱/ })) await user.type(field, '台積電')
    const submit = async (index: number) => {
      const button = screen.getAllByRole('button', { name: '儲存' })[index]
      if (!button) throw new Error('找不到儲存按鈕')
      await user.click(button)
      await vi.waitFor(() => expect(screen.getAllByRole('button', { name: '儲存' })).toHaveLength(2))
    }
    return { user, onSubmit, submit }
  }

  it('先斷線、再因為已知原因失敗：只有一張，說明換成新的，報讀也換成新的', async () => {
    const { submit } = await setup(new Error('network'), new ExplainedSubmitError('已知的原因。'))
    await submit(0)
    expect(await screen.findByText(NETWORK)).toBeInTheDocument()

    await submit(0)
    expect(await screen.findByText('已知的原因。')).toBeInTheDocument()
    expect(cardTitles()).toEqual(['無法儲存'])
    expect(screen.queryByText(NETWORK)).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('無法儲存。已知的原因。')
  })

  it('連續斷線兩次：只有一張，說明不變', async () => {
    const { onSubmit, submit } = await setup(new Error('network'), new Error('network'))
    await submit(0)
    await screen.findByText(NETWORK)
    await submit(0)

    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2))
    expect(cardTitles()).toEqual(['無法儲存'])
    expect(screen.getByText(NETWORK)).toBeInTheDocument()
  })

  it('只換掉自己的提示卡，其他來源和另一個表單的都留著', async () => {
    const { user, submit } = await setup(new Error('network'), new ExplainedSubmitError('已知的原因。'))
    await submit(0)
    await screen.findByText(NETWORK)
    await user.click(screen.getByRole('button', { name: '其他提示' }))
    await submit(1)
    await vi.waitFor(() => expect(cardTitles()).toEqual(['無法儲存', '登入沒有完成', '無法儲存']))

    await submit(0)
    await screen.findByText('已知的原因。')
    expect(cardTitles()).toEqual(['無法儲存', '無法儲存', '登入沒有完成'])
    expect(screen.getAllByText(NETWORK)).toHaveLength(1)
  })
})

describe('獨立一頁的表單', () => {
  it('送出放在標題列時下面沒有按鈕，送出中顯示「儲存中…」、焦點留在原處', async () => {
    const user = userEvent.setup()
    let finish = () => {}
    renderForm(() => new Promise<void>((resolve) => (finish = resolve)), { title: '券商帳戶', submitPlacement: 'header' })
    expect(screen.getByRole('heading', { level: 1, name: '券商帳戶' })).toBeInTheDocument()
    expect(screen.getAllByRole('button')).toHaveLength(1)

    await user.type(screen.getByRole('textbox', { name: /名稱/ }), '台積電{Enter}')
    const submit = await screen.findByRole('button', { name: '儲存中…' })
    expect(submit).toHaveFocus()
    expect(submit).toHaveAttribute('aria-disabled', 'true')
    finish()
    expect(await screen.findByRole('button', { name: '儲存' })).toBeInTheDocument()
  })

  it('有標題時「取消」在欄位前面、送出在最後', () => {
    renderForm(() => Promise.resolve(), { title: '新增券商帳戶', onCancel: vi.fn() })
    const [cancel, submit] = screen.getAllByRole('button')
    const field = screen.getByRole('textbox', { name: /名稱/ })
    expect(cancel).toHaveAccessibleName('取消')
    expect(submit).toHaveAccessibleName('儲存')
    expect(cancel?.compareDocumentPosition(field)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })
})

describe('送出錯誤顯示在表單內', () => {
  const errorCard = () => screen.queryByRole('group', { name: '無法儲存', description: /請再按一次儲存。$/ })

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  async function failOnce(user: UserEvent, onSubmit: NameFormProps['onSubmit']) {
    renderForm(onSubmit, { showErrorInForm: true })
    await user.type(screen.getByRole('textbox', { name: /名稱/ }), '台積電')
    await user.click(screen.getByRole('button', { name: '儲存' }))
    await vi.waitFor(() => expect(errorCard()).toHaveFocus())
  }

  it('錯誤卡在表單內並取得焦點，不顯示提示卡，填的內容保留', async () => {
    await failOnce(userEvent.setup(), () => Promise.reject(new Error('network')))

    expect(errorCard()?.closest('form')).not.toBeNull()
    expect(screen.getAllByText(/無法儲存/)).toHaveLength(1)
    expect(screen.queryByRole('button', { name: '關閉提示' })).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /名稱/ })).toHaveValue('台積電')
  })

  it('改欄位內容時錯誤卡還在；再送出時先收起，又失敗時重新出現並取得焦點', async () => {
    const user = userEvent.setup()
    let fail = () => {}
    const onSubmit = vi
      .fn<NameFormProps['onSubmit']>()
      .mockRejectedValueOnce(new Error('network'))
      .mockImplementationOnce(() => new Promise((_, reject) => (fail = () => reject(new Error('network')))))
    await failOnce(user, onSubmit)

    await user.type(screen.getByRole('textbox', { name: /名稱/ }), '二')
    expect(errorCard()).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '儲存' }))
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2))
    expect(errorCard()).not.toBeInTheDocument()

    fail()
    await vi.waitFor(() => expect(errorCard()).toHaveFocus())
  })

  it('對得到欄位的錯誤顯示在欄位下方，不出現錯誤卡', async () => {
    const user = userEvent.setup()
    renderForm(() => Promise.reject(new FieldSubmitError([{ name: 'name', message: '名稱已存在' }])), {
      showErrorInForm: true,
    })
    await user.type(screen.getByRole('textbox', { name: /名稱/ }), '台積電')
    await user.click(screen.getByRole('button', { name: '儲存' }))

    expect(await screen.findByText('名稱已存在')).toBeInTheDocument()
    expect(errorCard()).not.toBeInTheDocument()
  })

  it('送出中「取消」停用，結束後可以按', async () => {
    const user = userEvent.setup()
    let finish = () => {}
    const onCancel = vi.fn()
    renderForm(() => new Promise<void>((resolve) => (finish = resolve)), { onCancel })
    await user.type(screen.getByRole('textbox', { name: /名稱/ }), '台積電')
    await user.click(screen.getByRole('button', { name: '儲存' }))
    const cancel = screen.getByRole('button', { name: '取消' })
    await vi.waitFor(() => expect(cancel).toBeDisabled())

    finish()
    await vi.waitFor(() => expect(cancel).toBeEnabled())
    await user.click(cancel)
    expect(onCancel).toHaveBeenCalledTimes(1)
  })
})
