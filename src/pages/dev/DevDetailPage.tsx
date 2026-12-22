import { useNavigate } from 'react-router'
import { TextButton } from '@/components/ui/Button'

/** 範例的下一層頁面：測試進入下一層、返回時錯誤提示卡會關閉 */
export default function DevDetailPage() {
  const navigate = useNavigate()
  return (
    <>
      <TextButton onClick={() => void navigate(-1)}>‹ 返回</TextButton>
      <h1 className="mt-2 text-xl font-bold">範例下一層</h1>
      <p className="mt-2 text-mute">進到這頁時，錯誤與「登入沒有完成」提示卡應該已經關閉。</p>
    </>
  )
}
