import type { ReactNode } from 'react'
import { CloudOffIcon, LayersIcon } from '@/components/ui/Icons'

type StateBoxProps = {
  kind: 'error' | 'empty'
  title: string
  description: string
  /** 下一步按鈕，全寬上下排、間距 8px */
  actions?: ReactNode
}

/** 失敗或沒有資料時的說明卡 */
export function StateBox({ kind, title, description, actions }: StateBoxProps) {
  const isError = kind === 'error'
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className="mt-1 flex flex-col items-center rounded-[20px] border border-line bg-surface-card px-5 pt-8 pb-5 text-center"
    >
      <div
        className={`mb-3 flex size-14 items-center justify-center rounded-full ${isError ? 'bg-up-tint text-up' : 'bg-primary-tint text-acc'}`}
      >
        {isError ? <CloudOffIcon className="size-7" /> : <LayersIcon className="size-7" />}
      </div>
      <b className="text-base">{title}</b>
      <p className="mt-2 mb-4 max-w-[280px] text-sm leading-[1.6] text-mute">{description}</p>
      {actions && <div className="flex w-full flex-col gap-2">{actions}</div>}
    </div>
  )
}
