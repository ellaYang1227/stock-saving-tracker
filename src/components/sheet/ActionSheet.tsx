import { useId } from 'react'
import { BottomSheet } from '@/components/sheet/BottomSheet'
import { Button } from '@/components/ui/Button'
import { ChevronRightIcon } from '@/components/ui/Icons'

export type SheetAction = {
  label: string
  description: string
  /** 刪除項：紅字、不顯示箭頭 */
  danger?: boolean
  onSelect: () => void
}

type ActionSheetProps = {
  title: string
  actions: SheetAction[]
  onClose: () => void
}

/** 列表項目的動作選單：每項是標題＋一行說明 */
export function ActionSheet({ title, actions, onClose }: ActionSheetProps) {
  const titleId = useId()
  return (
    <BottomSheet labelledBy={titleId} onClose={onClose}>
      <h2 id={titleId} className="mb-2 text-base font-bold">
        {title}
      </h2>
      <ul>
        {actions.map((action) => (
          <li key={action.label}>
            <button
              type="button"
              className="flex min-h-[60px] w-full items-center gap-3 border-b border-line py-3 text-left"
              onClick={() => {
                onClose()
                action.onSelect()
              }}
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <b className={`text-base ${action.danger ? 'text-up' : ''}`}>{action.label}</b>
                <small className="text-[13px] text-mute">{action.description}</small>
              </span>
              {!action.danger && <ChevronRightIcon className="size-4 shrink-0 text-mute" />}
            </button>
          </li>
        ))}
      </ul>
      <Button variant="secondary" className="mt-3 w-full" onClick={onClose}>
        取消
      </Button>
    </BottomSheet>
  )
}
