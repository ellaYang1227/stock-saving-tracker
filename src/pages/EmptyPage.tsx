interface EmptyPageProps {
  title: string
}

/** 功能卡完成前的空頁面 */
export function EmptyPage({ title }: EmptyPageProps) {
  return (
    <>
      <title>{`${title}｜存股小帳本`}</title>
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-mute">這個頁面還在製作中。</p>
    </>
  )
}
