import { useMutation } from '@tanstack/react-query'
import { GoogleIcon } from '@/features/auth/GoogleIcon'
import { useAuth } from '@/features/auth/useAuth'

/** 設定頁的帳號區塊；正式的登入畫面由 US-1.1 處理 */
export function AccountSection() {
  const { isConfigured, isLoading, user, signIn, signOut } = useAuth()
  const { mutate, isPending, isError } = useMutation({ mutationFn: user ? signOut : signIn })

  const renderContent = () => {
    if (!isConfigured) return <p className="mt-2 text-mute">登入功能還沒設定。</p>
    if (isLoading) return <p className="mt-2 text-mute">讀取中…</p>
    return (
      <>
        <p className="mt-2 break-all text-mute">{user ? `已登入：${user.email}` : '登入後，資料會存到你的帳號。'}</p>
        <button
          type="button"
          className={`mt-3 flex min-h-11 items-center rounded-xl px-5 disabled:opacity-60 ${
            user
              ? 'bg-primary font-bold text-white'
              : 'gap-2.5 border border-[#747775] bg-white text-sm font-medium text-[#1f1f1f]'
          }`}
          disabled={isPending}
          onClick={() => mutate()}
        >
          {user ? (
            '登出'
          ) : (
            <>
              <GoogleIcon />
              使用 Google 帳戶登入
            </>
          )}
        </button>
        {isError && (
          <p role="alert" className="mt-2">
            {user ? '登出失敗，請再試一次。' : '無法開啟登入，請確認網路後再試一次。'}
          </p>
        )}
      </>
    )
  }

  return (
    <section aria-labelledby="account-heading" className="mt-6">
      <h2 id="account-heading" className="text-lg font-bold">
        帳號
      </h2>
      {renderContent()}
    </section>
  )
}
