import { useRegisterSW } from 'virtual:pwa-register/react'

export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  return (
    <div role="status">
      {needRefresh && (
        <div className="flex items-center justify-between gap-3 border-t border-line bg-bg px-4 py-3 text-sm">
          有新版本
          <button
            type="button"
            className="min-h-11 rounded-xl bg-[#1E3A8A] px-5 font-bold text-white"
            onClick={() => void updateServiceWorker(true)}
          >
            更新
          </button>
        </div>
      )}
    </div>
  )
}
