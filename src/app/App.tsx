import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppLayout } from '@/app/AppLayout'
import { TABS } from '@/app/tabs'
import { ToastProvider } from '@/components/toast/ToastProvider'
import { BrokerAccountEditPage } from '@/pages/BrokerAccountEditPage'
import { BrokerAccountNewPage } from '@/pages/BrokerAccountNewPage'
import { EmptyPage } from '@/pages/EmptyPage'
import { SettingsPage } from '@/pages/SettingsPage'

const queryClient = new QueryClient()

// 正式站的頁面一起載入、不延後：別的視窗更新後，留在舊版的視窗換頁時不需要再下載舊版檔案
// （https://github.com/ellaYang1227/stock-saving-tracker/issues/12〈驗收條件〉AC4）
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
              <Route path="/settings/accounts/new" element={<BrokerAccountNewPage />} />
              <Route path="/settings/accounts/:id" element={<BrokerAccountEditPage />} />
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
