/** 骨架的一塊；寬高由呼叫端給 */
export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <i
      className={`block animate-skeleton rounded bg-[linear-gradient(90deg,var(--line)_25%,var(--skeleton-hi)_50%,var(--line)_75%)] bg-size-[200%_100%] ${className}`}
    />
  )
}

/** 骨架卡片：清單型的預設版面，標題一行加幾列 */
export function SkeletonCard({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-hidden="true" className="mb-3 rounded-[20px] border border-line bg-surface-card p-4">
      <Skeleton className="h-3 w-[35%]" />
      <Skeleton className="mt-3 h-[30px] w-[60%]" />
      {Array.from({ length: rows }, (_, index) => (
        <div key={index}>
          <div className="mt-4 flex justify-between">
            <Skeleton className="h-3.5 w-[42%]" />
            <Skeleton className="h-3.5 w-[24%]" />
          </div>
          <Skeleton className="mt-2 h-2.5 w-[62%]" />
        </div>
      ))}
    </div>
  )
}
