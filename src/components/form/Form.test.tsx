import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { Form } from '@/components/form/Form'
import { TextField } from '@/components/form/TextField'
import { useZodForm } from '@/components/form/useZodForm'
import { ToastProvider } from '@/components/toast/ToastProvider'
import { ToastViewport } from '@/components/toast/ToastViewport'
import { FieldSubmitError } from '@/lib/submitError'

const schema = z.object({ name: z.string().trim().min(1, '請輸入名稱') })

function NameForm({ onSubmit }: { onSubmit: (values: z.infer<typeof schema>) => Promise<void> }) {
  const form = useZodForm(schema, { name: '' })
  return (
    <Form form={form} onSubmit={onSubmit} submitLabel="儲存">
      <TextField name="name" label="名稱" required />
    </Form>
  )
}

function renderForm(onSubmit: (values: z.infer<typeof schema>) => Promise<void>) {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <NameForm onSubmit={onSubmit} />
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
    await vi.waitFor(() => expect(field).toHaveFocus())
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
