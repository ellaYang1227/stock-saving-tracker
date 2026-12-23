import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/toast/ToastProvider'
import { ToastViewport } from '@/components/toast/ToastViewport'
import type { ToastOptions } from '@/components/toast/toastContext'
import { useToast } from '@/components/toast/useToast'

function Trigger({ options, label }: { options: ToastOptions; label: string }) {
  const { show } = useToast()
  return (
    <button type="button" onClick={() => show(options)}>
      {label}
    </button>
  )
}

function renderToasts(...triggers: { label: string; options: ToastOptions }[]) {
  return render(
    <MemoryRouter>
      <ToastProvider>
        {triggers.map((trigger) => (
          <Trigger key={trigger.label} {...trigger} />
        ))}
        <ToastViewport />
      </ToastProvider>
    </MemoryRouter>,
  )
}

/** 畫面上的提示卡標題，由上到下 */
const cardTitles = () => screen.queryAllByText(/./, { selector: 'b' }).map((node) => node.textContent)

describe('提示卡', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('新的提示卡排在最上面', async () => {
    const user = userEvent.setup()
    renderToasts(
      { label: '第一張', options: { kind: 'info', title: '舊的' } },
      { label: '第二張', options: { kind: 'ok', title: '新的' } },
    )
    await user.click(screen.getByRole('button', { name: '第一張' }))
    await user.click(screen.getByRole('button', { name: '第二張' }))
    expect(cardTitles()).toEqual(['新的', '舊的'])
  })

  it('成功提示 3 秒後自動消失，錯誤提示留著直到按關閉', () => {
    vi.useFakeTimers()
    renderToasts(
      { label: '成功', options: { kind: 'ok', title: '已儲存' } },
      { label: '錯誤', options: { kind: 'err', title: '無法儲存', description: '請再試一次' } },
    )
    act(() => screen.getByRole('button', { name: '成功' }).click())
    act(() => screen.getByRole('button', { name: '錯誤' }).click())
    expect(cardTitles()).toEqual(['無法儲存', '已儲存'])

    act(() => {
      vi.advanceTimersByTime(3000)
    })
    expect(cardTitles()).toEqual(['無法儲存'])

    act(() => screen.getByRole('button', { name: '關閉提示' }).click())
    expect(cardTitles()).toEqual([])
  })

  it('錯誤提示由 alert 報讀，其他由 status 報讀', async () => {
    const user = userEvent.setup()
    renderToasts(
      { label: '成功', options: { kind: 'ok', title: '已儲存' } },
      { label: '錯誤', options: { kind: 'err', title: '無法儲存', description: '請再試一次' } },
    )
    await user.click(screen.getByRole('button', { name: '成功' }))
    await user.click(screen.getByRole('button', { name: '錯誤' }))
    expect(within(screen.getByRole('status')).getByText('已儲存')).toBeInTheDocument()
    expect(within(screen.getByRole('alert')).getByText('無法儲存。請再試一次')).toBeInTheDocument()
  })
})
