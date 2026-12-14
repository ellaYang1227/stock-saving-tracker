import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Route, Routes } from 'react-router'
import { AppLayout } from '@/app/AppLayout'
import { tabs } from '@/app/tabs'
import { EmptyPage } from '@/pages/EmptyPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

const queryClient = new QueryClient()

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            {tabs.map((tab) => (
              <Route key={tab.path} path={tab.path} element={<EmptyPage title={tab.label} />} />
            ))}
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
