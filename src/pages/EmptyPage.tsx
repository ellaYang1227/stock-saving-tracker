import { PageTitle } from '@/components/ui/PageTitle'

interface EmptyPageProps {
  title: string
}

/** 功能卡完成前的空頁面 */
export function EmptyPage({ title }: EmptyPageProps) {
  return (
    <>
      <title>{`${title}｜存股小帳本`}</title>
      <PageTitle>{title}</PageTitle>
      <p className="mt-2 text-mute">這個頁面還在製作中。</p>
    </>
  )
}
