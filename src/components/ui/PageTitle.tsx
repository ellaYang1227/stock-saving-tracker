import type { ReactNode } from 'react'

/** 頁面標題：24px 粗體，行高 1.2、字距 -0.02em */
export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-2xl leading-[1.2] font-bold tracking-[-0.02em]">{children}</h1>
}
