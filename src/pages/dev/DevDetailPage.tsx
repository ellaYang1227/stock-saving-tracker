import { z } from 'zod'
import { Form } from '@/components/form/Form'
import { TextField } from '@/components/form/TextField'
import { useZodForm } from '@/components/form/useZodForm'
import { useToast } from '@/components/toast/useToast'
import { useGoBack } from '@/lib/useGoBack'

const schema = z.object({ name: z.string().trim().min(1, '請輸入帳戶名稱') })

/** 範例的下一層頁面：標題列左上是送出的獨立一頁表單；進入這頁、返回時錯誤提示卡會關閉 */
export default function DevDetailPage() {
  const goBack = useGoBack('/dev/components')
  const { show } = useToast()
  const form = useZodForm(schema, { name: '國泰證券' })

  const handleSubmit = async () => {
    await new Promise((resolve) => window.setTimeout(resolve, 2000))
    goBack()
    show({ kind: 'ok', title: '已儲存' })
  }

  return (
    <Form form={form} onSubmit={handleSubmit} submitLabel="完成" title="範例下一層" submitPlacement="header">
      <TextField name="name" label="帳戶名稱" required autoComplete="off" />
      <p className="text-mute">進到這頁時，錯誤與「登入沒有完成」提示卡應該已經關閉。</p>
    </Form>
  )
}
