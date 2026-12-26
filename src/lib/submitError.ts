/** 後端擋下、能對應到欄位的錯誤；Form 會顯示在欄位下方並把焦點移過去 */
export class FieldSubmitError<TName extends string = string> extends Error {
  readonly fieldErrors: { name: TName; message: string }[]

  constructor(fieldErrors: { name: TName; message: string }[]) {
    super('欄位驗證失敗')
    this.name = 'FieldSubmitError'
    this.fieldErrors = fieldErrors
  }
}

/** instanceof 對泛型類別會推成 any，用這個判斷才保留欄位名稱的型別 */
export function isFieldSubmitError(error: unknown): error is FieldSubmitError {
  return error instanceof FieldSubmitError
}

/** 對不到欄位、但知道原因的錯誤；Form 用 message 當錯誤提示卡的說明，取代「網路不穩…」 */
export class ExplainedSubmitError extends Error {
  override readonly name = 'ExplainedSubmitError'
}
