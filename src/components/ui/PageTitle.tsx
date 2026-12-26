import type { ReactNode } from 'react'

const HEADER_CLASS = 'mt-1 mb-3 flex min-h-10 items-center'

/** 分頁的標題：24px 粗體，行高 1.2、字距 -0.02em；標題列高 40px，和原型相同 */
export function PageTitle({ children }: { children: ReactNode }) {
  return (
    <div className={HEADER_CLASS}>
      <h1 className="text-2xl leading-[1.2] font-bold tracking-[-0.02em]">{children}</h1>
    </div>
  )
}

/** 下一層頁面的標題列：左邊放返回、取消或完成（TextButton），20px 標題置中 */
export function SubpageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    // 文字按鈕的可點範圍是 44px，用負邊距抵銷，標題列維持 40px；文字靠左，和按鈕的左內距對齊
    <div className={`${HEADER_CLASS} relative [&>button]:-my-0.5 [&>button]:justify-start`}>
      {children}
      <h1 className="pointer-events-none absolute inset-x-24 truncate text-center text-xl leading-[1.2] font-bold tracking-[-0.02em]">
        {title}
      </h1>
    </div>
  )
}
