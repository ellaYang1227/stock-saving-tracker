import type { ReactNode } from 'react'

/** 表單下方的說明文字 */
export function Note({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-xs leading-normal text-mute">{children}</p>
}
