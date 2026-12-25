import { useEffect, useRef } from 'react'
import { useParams } from 'react-router'
import { QueryState } from '@/components/state/QueryState'
import { useToast } from '@/components/toast/useToast'
import { SubpageHeader } from '@/components/ui/PageTitle'
import type { AccountChanges } from '@/features/accounts/accountChanges'
import { canDeleteUnusedAccount } from '@/features/accounts/accountList'
import { EditAccountForm } from '@/features/accounts/EditAccountForm'
import { useBrokerAccountActions, useBrokerAccounts } from '@/features/accounts/useBrokerAccounts'
import { RequireSignIn } from '@/features/auth/RequireSignIn'
import { useGoBack } from '@/lib/useGoBack'

export function BrokerAccountEditPage() {
  const { id = '' } = useParams()
  return (
    <>
      <title>券商帳戶｜存股小帳本</title>
      {/* key：換到另一個帳戶時重新建立表單 */}
      <RequireSignIn>{(user) => <AccountEditor key={id} accountId={id} userId={user.id} />}</RequireSignIn>
    </>
  )
}

function AccountEditor({ accountId, userId }: { accountId: string; userId: string }) {
  const query = useBrokerAccounts(userId)
  const { update, remove } = useBrokerAccountActions(userId)
  const { show } = useToast()
  const goBack = useGoBack('/settings')

  // 已經讀到資料就一直顯示表單：背景重新讀取失敗時，不能把填到一半的內容換成錯誤畫面
  if (!query.data) {
    return (
      <>
        <SubpageHeader title="券商帳戶" />
        <QueryState query={query}>{() => null}</QueryState>
      </>
    )
  }

  const account = query.data.find(({ id }) => id === accountId)
  // 剛在這裡刪掉，或在別的裝置刪掉、網址不對
  if (!account) return <LeavePage onLeave={goBack} />

  const handleSave = async (changes: AccountChanges) => {
    await update(account.id, changes)
    goBack()
    show({ kind: 'ok', title: '已更新券商帳戶' })
  }

  return (
    <EditAccountForm
      account={account}
      canDelete={canDeleteUnusedAccount(account, query.data)}
      onSave={handleSave}
      onDelete={() => remove(account.id)}
    />
  )
}

/** 顯示時離開這一頁；只執行一次，重複執行會多退一頁 */
function LeavePage({ onLeave }: { onLeave: () => void }) {
  const hasLeftRef = useRef(false)
  useEffect(() => {
    if (hasLeftRef.current) return
    hasLeftRef.current = true
    onLeave()
  }, [onLeave])
  return null
}
