import { PageTitle } from '@/components/ui/PageTitle'
import { BrokerAccountsCard } from '@/features/accounts/BrokerAccountsCard'
import { AccountSection } from '@/features/auth/AccountSection'

export function SettingsPage() {
  return (
    <>
      <title>設定｜存股小帳本</title>
      <PageTitle>設定</PageTitle>
      <AccountSection />
      <BrokerAccountsCard />
    </>
  )
}
