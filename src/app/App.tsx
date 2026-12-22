import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppLayout } from '@/app/AppLayout'
import { TABS } from '@/app/tabs'
import { ToastProvider } from '@/components/toast/ToastProvider'
import { EmptyPage } from '@/pages/EmptyPage'
import { SettingsPage } from '@/pages/SettingsPage'

const queryClient = new QueryClient()

// 範例畫面只在本機開發時註冊，建置後的檔案不含它
const DevComponentsPage = import.meta.env.DEV ? lazy(() => import('@/pages/dev/DevComponentsPage')) : null
const DevDetailPage = import.meta.env.DEV ? lazy(() => import('@/pages/dev/DevDetailPage')) : null

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastProvider>
          <Routes>
            <Route element={<AppLayout />}>
              {TABS.map((tab) => (
                <Route
                  key={tab.path}
                  path={tab.path}
                  element={tab.path === '/settings' ? <SettingsPage /> : <EmptyPage title={tab.label} />}
                />
              ))}
              {DevComponentsPage && <Route path="/dev/components" element={<Suspense><DevComponentsPage /></Suspense>} />}
              {DevDetailPage && <Route path="/dev/components/detail" element={<Suspense><DevDetailPage /></Suspense>} />}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
