import { Outlet } from 'react-router'
import { TabBar } from '@/components/TabBar'
import { ToastViewport } from '@/components/toast/ToastViewport'
import { UpdatePrompt } from '@/components/UpdatePrompt'
import { SignInErrorNotice } from '@/features/auth/SignInErrorNotice'

export function AppLayout() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col">
      <SignInErrorNotice />
      <UpdatePrompt />
      <main className="flex-1 px-4 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-6">
        <Outlet />
      </main>
      {/* 提示卡在分頁列上方、跟著頁面排版，不會蓋住最後一行內容 */}
      <div className="sticky bottom-0">
        <ToastViewport />
        <TabBar />
      </div>
    </div>
  )
}
