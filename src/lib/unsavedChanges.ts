// 哪些表單有還沒儲存的內容。只在記憶體，每個視窗各自一份
const unsavedKeys = new Set<string>()

/** 表單用：內容改過但還沒儲存時設成 true，存好或離開時設回 false */
export function setUnsavedChanges(key: string, hasChanges: boolean) {
  if (hasChanges) unsavedKeys.add(key)
  else unsavedKeys.delete(key)
}

/** 這個視窗有沒有還沒儲存的內容（更新到新版前用來決定要不要重新整理、要不要先問） */
export function hasUnsavedChanges() {
  return unsavedKeys.size > 0
}
