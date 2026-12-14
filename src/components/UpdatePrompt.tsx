import { useAppUpdate } from '@/lib/useAppUpdate'

export function UpdatePrompt() {
  const { hasUpdate, applyUpdate } = useAppUpdate()

  return (
    <div role="status">
      {hasUpdate && (
        <div className="flex items-center justify-between gap-3 border-t border-line bg-bg px-4 py-3 text-sm">
          有新版本
          <button
            type="button"
            className="min-h-11 rounded-xl bg-primary px-5 font-bold text-white"
            onClick={applyUpdate}
          >
            更新
          </button>
        </div>
      )}
    </div>
  )
}
