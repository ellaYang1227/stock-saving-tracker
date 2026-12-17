// 排程類 Edge Function 共用：回應 JSON、驗證 x-cron-secret

export const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

// 逐字比對到最後，回應時間不會透露密碼對了幾個字
export function isSameSecret(given: string, expected: string) {
  const a = new TextEncoder().encode(given)
  const b = new TextEncoder().encode(expected)
  let diff = a.length ^ b.length
  for (let i = 0; i < b.length; i++) diff |= (a[i] ?? 0) ^ b[i]
  return diff === 0
}

// 帶了正確的排程密碼才回 true；CRON_SECRET 沒設定時一律拒絕
export const hasCronSecret = (req: Request) => {
  const secret = Deno.env.get('CRON_SECRET')
  return Boolean(secret) && isSameSecret(req.headers.get('x-cron-secret') ?? '', secret!)
}
