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
      <main className="page-column flex-1 px-[max(1rem,env(safe-area-inset-left),env(safe-area-inset-right))] pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-6">
        <Outlet />
      </main>
      {/* 提示卡在分頁列上方、跟著頁面排版，不會蓋住最後一行內容；提示卡左右的空白不擋後面的點擊 */}
      <div className="pointer-events-none sticky bottom-0 *:pointer-events-auto">
        <div className="page-column">
          <ToastViewport />
        </div>
        <TabBar />
      </div>
    </div>
  )
}
