import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <>
      <title>找不到頁面｜存股</title>
      <h1 className="text-2xl font-bold">找不到頁面</h1>
      <Link to="/" className="mt-2 inline-flex min-h-11 items-center text-accent underline">
        回總覽
      </Link>
    </>
  )
}
