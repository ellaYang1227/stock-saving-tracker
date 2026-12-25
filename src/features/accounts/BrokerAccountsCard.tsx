import { Fragment, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { QueryState } from '@/components/state/QueryState'
import { SkeletonCard } from '@/components/state/Skeleton'
import { Button, TextButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ChevronRightIcon, PlusIcon } from '@/components/ui/Icons'
import { isTwAccount, isUsAccount, type BrokerAccount } from '@/features/accounts/accountList'
import {
  MARKET_LABELS,
  REBATE_METHOD_LABELS,
  SETTLEMENT_LABELS,
  US_ACCOUNT_TYPE_LABELS,
} from '@/features/accounts/options'
import { useBrokerAccounts } from '@/features/accounts/useBrokerAccounts'
import { useAuth } from '@/features/auth/useAuth'

const NEW_ACCOUNT_PATH = '/settings/accounts/new'

/** 設定頁的「券商帳戶與手續費」；登入後才顯示 */
export function BrokerAccountsCard() {
  const { user } = useAuth()
  if (!user) return null
  return (
    <div className="mt-3">
      <AccountsState userId={user.id} />
    </div>
  )
}

function AccountsState({ userId }: { userId: string }) {
  const query = useBrokerAccounts(userId)
  const navigate = useNavigate()
  const openNewAccount = () => void navigate(NEW_ACCOUNT_PATH)
  return (
    <QueryState
      query={query}
      skeleton={<SkeletonCard />}
      isEmpty={(accounts) => accounts.length === 0}
      empty={{
        title: '還沒有券商帳戶',
        description: '新增你在用的券商並設定手續費，之後記錄交易會自動帶入。',
        actions: <Button onClick={openNewAccount}>新增券商帳戶</Button>,
      }}
    >
      {(accounts) => (
        <Card className="p-4">
          <div className="flex min-h-10 items-center justify-between gap-3">
            <h2 className="text-base font-bold">券商帳戶與手續費</h2>
            <TextButton className="-my-0.5 shrink-0" onClick={openNewAccount}>
              <PlusIcon className="size-4" />
              新增
            </TextButton>
          </div>
          <AccountGroup title={MARKET_LABELS.TW} accounts={accounts.filter(isTwAccount)} />
          <AccountGroup title={MARKET_LABELS.US} accounts={accounts.filter(isUsAccount)} />
          <p className="my-2 text-xs leading-normal text-mute">修改費率只影響之後的交易，不會改寫舊紀錄。</p>
        </Card>
      )}
    </QueryState>
  )
}

/** 沒有帳戶的市場不顯示標題 */
function AccountGroup({ title, accounts }: { title: string; accounts: BrokerAccount[] }) {
  if (accounts.length === 0) return null
  return (
    <>
      <h3 className="mt-3 text-xs leading-normal text-mute">{title}</h3>
      <ul>
        {accounts.map((account) => (
          <li key={account.id} className="border-b border-line">
            <AccountRow account={account} />
          </li>
        ))}
      </ul>
    </>
  )
}

function AccountRow({ account }: { account: BrokerAccount }) {
  const { tags, summary } = describeAccount(account)
  return (
    <Link to={`/settings/accounts/${account.id}`} className="flex items-center gap-3 px-0.5 py-3">
      <span className="min-w-0 flex-1">
        <span className={`flex flex-wrap items-center gap-2 font-medium ${tags.length > 0 ? 'mb-1' : ''}`}>
          <span className="min-w-0 wrap-anywhere">{account.name}</span>
          {tags.map((tag) => (
            <Tag key={tag}>{tag}</Tag>
          ))}
        </span>
        <span className="block text-[13px] text-mute">
          {summary.map((part, index) => (
            <Fragment key={part}>
              {/* 放不下時整段換到下一行，「·」跟著前一段 */}
              {index > 0 && ' '}
              <span className="whitespace-nowrap">{index < summary.length - 1 ? `${part} ·` : part}</span>
            </Fragment>
          ))}
        </span>
      </span>
      <ChevronRightIcon className="size-4 shrink-0 text-mute" />
    </Link>
  )
}

function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-5 shrink-0 items-center rounded border border-line px-2 text-[11px] leading-none font-normal text-mute">
      {children}
    </span>
  )
}

/** 名稱旁的標籤與第二行的每一段 */
function describeAccount(account: BrokerAccount): { tags: string[]; summary: string[] } {
  const defaultTags = account.is_default ? ['預設'] : []
  if (isUsAccount(account)) {
    return {
      tags: ['USD', ...defaultTags],
      summary: [
        US_ACCOUNT_TYPE_LABELS[account.us_account_type],
        `手續費 ${account.us_fee_rate}%`,
        `最低 US$${account.us_min_fee}`,
        SETTLEMENT_LABELS[account.settlement_currency],
      ],
    }
  }
  return {
    tags: defaultTags,
    summary: [
      `整股 ${account.lot_discount} 折／零股 ${account.odd_lot_discount} 折`,
      `最低 ${account.lot_min_fee}／${account.odd_lot_min_fee} 元`,
      `定期定額 ${account.recurring_fee} 元`,
      REBATE_METHOD_LABELS[account.rebate_method],
    ],
  }
}
