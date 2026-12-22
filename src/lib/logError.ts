/**
 * 記錄非預期的錯誤，開發時才看得出是程式壞了還是網路問題。
 * 只記 name 與 message：supabase-js 錯誤的 details 帶整列資料（含金額），不記錄
 */
export function logError(context: string, error: unknown) {
  console.error(context, error instanceof Error ? `${error.name}: ${error.message}` : String(error))
}
