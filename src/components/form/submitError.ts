/** 後端擋下、能對應到欄位的錯誤；Form 會顯示在欄位下方並把焦點移過去 */
export class FieldSubmitError extends Error {
  readonly fieldErrors: { name: string; message: string }[]

  constructor(fieldErrors: { name: string; message: string }[]) {
    super('欄位驗證失敗')
    this.name = 'FieldSubmitError'
    this.fieldErrors = fieldErrors
  }
}
