import { NewAccountForm } from '@/features/accounts/NewAccountForm'
import { RequireSignIn } from '@/features/auth/RequireSignIn'

export function BrokerAccountNewPage() {
  return (
    <>
      <title>新增券商帳戶｜存股小帳本</title>
      <RequireSignIn>{(user) => <NewAccountForm userId={user.id} />}</RequireSignIn>
    </>
  )
}
