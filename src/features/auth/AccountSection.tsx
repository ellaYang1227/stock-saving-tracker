import { useMutation } from '@tanstack/react-query'
import { useToast } from '@/components/toast/useToast'
import { TextButton } from '@/components/ui/Button'
import { GoogleIcon } from '@/features/auth/GoogleIcon'
import { useAuth } from '@/features/auth/useAuth'

/** 設定頁的帳號區塊；正式的登入畫面由 US-1.1 處理 */
export function AccountSection() {
  const { isConfigured, isLoading, user, signIn, signOut } = useAuth()
  const { show } = useToast()
  const { mutate, isPending } = useMutation({
    mutationFn: user ? signOut : signIn,
    onError: () =>
      show(
        user
          ? { id: 'account-auth-error', kind: 'err', title: '登出失敗', description: '請再試一次' }
          : { id: 'account-auth-error', kind: 'err', title: '無法開啟登入', description: '請確認網路後再試一次' },
      ),
  })

  const renderContent = () => {
    if (!isConfigured) return <p className="mt-2 text-mute">登入功能還沒設定。</p>
    if (isLoading) return <p className="mt-2 text-mute">讀取中…</p>
    if (user) {
      return (
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="min-w-0 break-all text-mute">已登入：{user.email}</p>
          <TextButton className="shrink-0" disabled={isPending} onClick={() => mutate()}>
            登出
          </TextButton>
        </div>
      )
    }
    return (
      <>
        <p className="mt-2 text-mute">登入後，資料會存到你的帳號。</p>
        {/* Google 品牌按鈕：顏色與 14px 字級照 Google 規範，高度與內距照一般按鈕 */}
        {/* eslint-disable-next-line no-restricted-syntax -- 品牌按鈕的底色、框線、字色不能改成共用按鈕的樣式 */}
        <button
          type="button"
          className="mt-3 flex h-[46px] items-center gap-3 rounded-xl border border-[#747775] bg-white px-3 text-sm font-medium text-[#1f1f1f] disabled:opacity-70"
          disabled={isPending}
          onClick={() => mutate()}
        >
          <GoogleIcon />
          使用 Google 帳戶登入
        </button>
      </>
    )
  }

  return (
    <section aria-labelledby="account-heading" className="mt-6">
      <h2 id="account-heading" className="text-base font-bold">
        帳號
      </h2>
      {renderContent()}
    </section>
  )
}
