import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { StateBox } from '@/components/state/StateBox'
import { SkeletonCard } from '@/components/state/Skeleton'
import { Button } from '@/components/ui/Button'

type QueryStateProps<T> = {
  query: Pick<UseQueryResult<T>, 'data' | 'isPending' | 'isError' | 'refetch' | 'isRefetching'>
  /** 載入中的骨架，預設兩張清單型骨架卡片 */
  skeleton?: ReactNode
  /** 和 empty 一起給；不會有「沒有資料」的畫面（例如編輯一筆）兩個都不用給 */
  isEmpty?: (data: T) => boolean
  empty?: { title: string; description: string; actions?: ReactNode }
  children: (data: T) => ReactNode
}

/** 資料畫面的三種狀態：載入中、失敗、沒有資料，其餘交給 children 畫 */
export function QueryState<T>({ query, skeleton, isEmpty, empty, children }: QueryStateProps<T>) {
  if (query.isPending || (query.isError && query.isRefetching)) {
    return (
      <div role="status">
        <span className="sr-only">載入中…</span>
        {skeleton ?? (
          <>
            <SkeletonCard />
            <SkeletonCard rows={4} />
          </>
        )}
      </div>
    )
  }
  if (query.isError) {
    return (
      <StateBox
        kind="error"
        title="無法載入資料"
        description="請確認網路連線後重試。已記錄的交易不會遺失。"
        actions={<Button onClick={() => void query.refetch()}>重試</Button>}
      />
    )
  }
  // Pick 之後 TypeScript 無法從 isPending、isError 推得 data 已經有值；TanStack Query 的 data 不會是 undefined
  const { data } = query
  if (data === undefined) return null
  if (empty && isEmpty?.(data)) return <StateBox kind="empty" {...empty} />
  return children(data)
}
