import { Outlet } from 'react-router'
import { TabBar } from '@/components/TabBar'
import { ToastViewport } from '@/components/toast/ToastViewport'
import { UpdatePrompt } from '@/components/UpdatePrompt'
import { SignInErrorNotice } from '@/features/auth/SignInErrorNotice'

export function AppLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SignInErrorNotice />
      <UpdatePrompt />
      {/* 原型只有頁面內容用 text-pretty；分頁列、提示卡、底部視窗維持一般換行 */}
      <main className="mx-auto w-full max-w-xl flex-1 px-4 text-pretty pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-6">
        <Outlet />
      </main>
      {/* 提示卡在分頁列上方、跟著頁面排版，不會蓋住最後一行內容；提示卡左右的空白不擋後面的點擊 */}
      <div className="pointer-events-none sticky bottom-0 *:pointer-events-auto">
        <div className="mx-auto max-w-xl">
          <ToastViewport />
        </div>
        <TabBar />
      </div>
    </div>
  )
}
