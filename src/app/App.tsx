import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppLayout } from '@/app/AppLayout'
import { TABS } from '@/app/tabs'
import { EmptyPage } from '@/pages/EmptyPage'
import { SettingsPage } from '@/pages/SettingsPage'

const queryClient = new QueryClient()

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            {TABS.map((tab) => (
              <Route
                key={tab.path}
                path={tab.path}
                element={tab.path === '/settings' ? <SettingsPage /> : <EmptyPage title={tab.label} />}
              />
            ))}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
