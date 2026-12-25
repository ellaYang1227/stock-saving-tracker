import { FieldSubmitError } from '@/lib/submitError'

/**
 * 資料庫限制名稱對到的欄位與錯誤訊息，例如 { brokers_name_key: { name: 'name', message: '已有同名的帳戶' } }。
 * 用表單的欄位路徑當 TName（ConstraintMap<Path<FormInput>>），欄位名稱寫錯或改名時建置就會報錯
 */
export type ConstraintMap<TName extends string = string> = Record<string, { name: TName; message: string }>

type PostgrestLikeError = { code?: string; message: string }

const CONSTRAINT_CODES = new Set(['23514', '23505'])

/**
 * 把 supabase-js 的寫入錯誤換成表單看得懂的錯誤：
 * check（23514）、unique（23505）違規時依限制名稱對到欄位，丟出 FieldSubmitError；
 * 對不到的照原樣丟出，表單顯示成送出失敗。只讀 code 與 message，details 含整列資料，不顯示也不記錄
 */
export function throwFormError<TName extends string>(
  error: PostgrestLikeError,
  constraints: ConstraintMap<TName>,
): never {
  if (error.code && CONSTRAINT_CODES.has(error.code)) {
    const constraint = /constraint "([^"]+)"/.exec(error.message)?.[1]
    const field = constraint ? constraints[constraint] : undefined
    if (field) throw new FieldSubmitError([field])
  }
  throw new Error(error.code ? `寫入失敗（${error.code}）` : '寫入失敗')
}

/** 編輯、刪除被 RLS 擋下時不回錯誤、只回 0 筆，要當成失敗 */
export function assertAffected<T>(rows: readonly T[] | null): asserts rows is readonly [T, ...T[]] {
  if (!rows || rows.length === 0) throw new Error('沒有可以修改的資料')
}
