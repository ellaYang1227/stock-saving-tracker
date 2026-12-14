import { Outlet } from 'react-router'
import { TabBar } from '@/components/TabBar'
import { UpdatePrompt } from '@/components/UpdatePrompt'
import { SignInErrorNotice } from '@/features/auth/SignInErrorNotice'

export function AppLayout() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col">
      <main className="flex-1 px-4 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-6">
        <SignInErrorNotice />
        <Outlet />
      </main>
      <div className="sticky bottom-0">
        <UpdatePrompt />
        <TabBar />
      </div>
    </div>
  )
}
