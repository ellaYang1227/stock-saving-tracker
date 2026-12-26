import { useQuery } from '@tanstack/react-query'
import { useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Path } from 'react-hook-form'
import { z } from 'zod'
import { Form } from '@/components/form/Form'
import { fieldControlClass } from '@/components/form/fieldStyles'
import { SegmentedField } from '@/components/form/SegmentedField'
import { SelectField } from '@/components/form/SelectField'
import { SwitchField } from '@/components/form/SwitchField'
import { TextField } from '@/components/form/TextField'
import { useZodForm } from '@/components/form/useZodForm'
import { ActionSheet } from '@/components/sheet/ActionSheet'
import { BottomSheet } from '@/components/sheet/BottomSheet'
import { ConfirmSheet } from '@/components/sheet/ConfirmSheet'
import { QueryState } from '@/components/state/QueryState'
import { useToast } from '@/components/toast/useToast'
import { Button, TextButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ChevronRightIcon } from '@/components/ui/Icons'
import { PageTitle } from '@/components/ui/PageTitle'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { throwFormError, type ConstraintMap } from '@/lib/dbErrors'

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

/** 範例畫面（只在本機開發時開得到）：逐一檢查共用元件 */
export default function DevComponentsPage() {
  return (
    <>
      <title>共用元件範例｜存股小帳本</title>
      <PageTitle>共用元件範例</PageTitle>
      <p className="text-[13px] text-mute">只在本機開發時開得到，不進正式站。</p>
      <ButtonsDemo />
      <Section title="卡片">
        <Card className="p-4">卡片內容</Card>
      </Section>
      <SegmentedDemo />
      <FormDemo />
      <DataStateDemo />
      <ToastDemo />
      <SheetDemo />
      <SheetFormDemo />
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-3 text-base font-bold">{title}</h2>
      {children}
    </section>
  )
}

/** 範例的切換選單（不屬於共用元件） */
function DemoSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <label className="mb-3 block">
      <span className="mb-1 block text-[13px] text-mute">{label}</span>
      {/* eslint-disable-next-line no-restricted-syntax -- 範例頁的切換選單不屬於表單，SelectField 要放在 Form 裡 */}
      <select
        className={`${fieldControlClass('md')} appearance-none`}
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

function ButtonsDemo() {
  return (
    <Section title="按鈕">
      <div className="grid grid-cols-2 gap-2">
        <Button>主要</Button>
        <Button variant="secondary">次要</Button>
        <Button variant="neutral">取消</Button>
        <Button variant="danger">刪除</Button>
        <Button busy>儲存</Button>
        <Button size="sm">小按鈕</Button>
        <Button variant="danger-text">刪除（純文字）</Button>
      </div>
      <TextButton className="mt-2">純文字按鈕</TextButton>
    </Section>
  )
}

function SegmentedDemo() {
  const [value, setValue] = useState<'buy' | 'sell'>('buy')
  return (
    <Section title="分段切換">
      <SegmentedControl
        label="買賣"
        value={value}
        onChange={setValue}
        options={[
          { value: 'buy', label: '買進' },
          { value: 'sell', label: '賣出' },
        ]}
      />
    </Section>
  )
}

const demoSchema = z.object({
  name: z.string().trim().min(1, '請輸入帳戶名稱').max(20, '帳戶名稱最多 20 字'),
  fee: z
    .string()
    .trim()
    .min(1, '請輸入手續費折數')
    .transform(Number)
    .pipe(z.number('請輸入數字').gt(0, '折數要大於 0').max(10, '折數最多 10 折')),
  note: z.string().max(10, '備註最多 10 字'),
  kind: z.enum(['tw', 'us']),
  rebate: z.enum(['instant', 'monthly']),
  isDefault: z.boolean(),
  isLockedDefault: z.boolean(),
})

type SubmitResult = 'ok' | 'network' | 'field' | 'unmapped'

const demoConstraints: ConstraintMap<Path<z.input<typeof demoSchema>>> = {
  demo_accounts_name_key: { name: 'name', message: '已經有同名的帳戶' },
}

const SUBMIT_RESULT_LABEL = '送出結果（送出延遲 2 秒）'

const SUBMIT_RESULT_OPTIONS: { value: SubmitResult; label: string }[] = [
  { value: 'ok', label: '成功' },
  { value: 'network', label: '失敗：網路斷線' },
  { value: 'field', label: '失敗：資料庫擋下，對得到欄位' },
]

/** 模擬送出：等 2 秒後照選單成功或失敗 */
async function simulateSubmit(result: SubmitResult) {
  await wait(2000)
  if (result === 'network') throw new Error('網路斷線')
  if (result === 'field') {
    throwFormError(
      { code: '23505', message: 'duplicate key value violates unique constraint "demo_accounts_name_key"' },
      demoConstraints,
    )
  }
  if (result === 'unmapped') {
    throwFormError({ code: '23514', message: 'new row violates check constraint "demo_accounts_other_check"' }, {})
  }
}

function FormDemo() {
  const { show } = useToast()
  const [result, setResult] = useState<SubmitResult>('ok')
  const form = useZodForm(demoSchema, {
    name: '',
    fee: '',
    note: '',
    kind: 'tw',
    rebate: 'instant',
    isDefault: false,
    isLockedDefault: true,
  })

  const handleSubmit = async () => {
    await simulateSubmit(result)
    show({ kind: 'ok', title: '已儲存' })
  }

  return (
    <Section title="表單">
      <DemoSelect<SubmitResult>
        label={SUBMIT_RESULT_LABEL}
        value={result}
        onChange={setResult}
        options={[...SUBMIT_RESULT_OPTIONS, { value: 'unmapped', label: '失敗：資料庫擋下，對不到欄位' }]}
      />
      <Form form={form} onSubmit={handleSubmit} submitLabel="儲存">
        <TextField name="name" label="帳戶名稱" required autoComplete="off" />
        <TextField name="fee" label="手續費折數" required inputMode="decimal" hint="6 代表六折" />
        <TextField name="note" label="備註（sm 欄位）" size="sm" />
        <SelectField
          name="kind"
          label="市場"
          required
          options={[
            { value: 'tw', label: '台股' },
            { value: 'us', label: '美股' },
          ]}
        />
        <SegmentedField
          name="rebate"
          label="折扣方式"
          options={[
            { value: 'instant', label: '當下扣' },
            { value: 'monthly', label: '月底退' },
          ]}
        />
        <SwitchField name="isDefault" label="設為預設帳戶" />
        <SwitchField
          name="isLockedDefault"
          label="不能關的開關"
          lockedOn
          hint="要更換預設帳戶，請到另一個帳戶開啟"
        />
        <Button variant="secondary" className="mt-3 w-full" onClick={() => form.reset()}>
          取消
        </Button>
      </Form>
    </Section>
  )
}

type DataMode = 'loading' | 'error' | 'empty' | 'ok'

function DataStateDemo() {
  const [mode, setMode] = useState<DataMode>('ok')
  const query = useQuery({
    queryKey: ['dev-data-state', mode],
    retry: false,
    queryFn: async () => {
      if (mode === 'loading') return new Promise<string[]>(() => undefined)
      await wait(800)
      if (mode === 'error') throw new Error('模擬失敗')
      return mode === 'empty' ? [] : ['0050 元大台灣50', '0056 元大高股息', '2330 台積電']
    },
  })

  return (
    <Section title="資料狀態">
      <DemoSelect<DataMode>
        label="狀態"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'ok', label: '正常' },
          { value: 'loading', label: '載入中' },
          { value: 'error', label: '失敗' },
          { value: 'empty', label: '沒有資料' },
        ]}
      />
      <QueryState
        query={query}
        isEmpty={(items) => items.length === 0}
        empty={{
          title: '還沒有持股',
          description: '新增第一筆交易，或匯入券商對帳單，開始記錄你的存股。',
          actions: (
            <>
              <Button>新增第一筆交易</Button>
              <Button variant="secondary">匯入對帳單</Button>
            </>
          ),
        }}
      >
        {(items) => (
          <Card className="px-4">
            <ul>
              {items.map((item) => (
                <li key={item} className="border-b border-line py-3 last:border-b-0">
                  {item}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </QueryState>
    </Section>
  )
}

function ToastDemo() {
  const { show } = useToast()
  return (
    <Section title="提示卡">
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => show({ kind: 'ok', title: '已儲存' })}>
          成功
        </Button>
        <Button
          variant="secondary"
          onClick={() => show({ kind: 'ok', title: '已暫停所有通知', description: '設定都保留著' })}
        >
          成功＋說明
        </Button>
        <Button variant="secondary" onClick={() => show({ kind: 'info', title: '已複製代號' })}>
          一般資訊
        </Button>
        <Button
          variant="secondary"
          onClick={() => show({ kind: 'err', title: '無法刪除帳戶', description: '請稍後再試' })}
        >
          錯誤＋說明
        </Button>
        <Button variant="secondary" onClick={() => show({ kind: 'err', title: '無法刪除帳戶' })}>
          錯誤
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            show({
              kind: 'info',
              title: '有新版本',
              action: { label: '更新', onClick: () => show({ kind: 'info', title: '按了更新' }) },
              closeOnRouteChange: false,
            })
          }
        >
          帶按鈕（藍綠）
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            show({
              kind: 'info',
              title: '有新版本',
              description: '更新後會重新整理',
              action: { label: '更新', onClick: () => show({ kind: 'info', title: '按了更新' }) },
              closeOnRouteChange: false,
            })
          }
        >
          帶按鈕＋說明
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            show({
              kind: 'err',
              title: '登入沒有完成',
              action: { label: '再試一次', onClick: () => show({ kind: 'info', title: '按了再試一次' }) },
            })
          }
        >
          帶按鈕（紅）
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            show({
              kind: 'err',
              title: '登入沒有完成',
              description: '請確認網路後再試一次',
              action: { label: '再試一次', onClick: () => show({ kind: 'info', title: '按了再試一次' }) },
            })
          }
        >
          帶按鈕＋說明（紅）
        </Button>
      </div>
      <Link
        to="/dev/components/detail"
        className="mt-3 flex min-h-11 items-center justify-between rounded-xl border border-line px-3"
      >
        進到下一層：獨立一頁的表單（錯誤提示卡會關閉）
        <ChevronRightIcon className="size-4 text-mute" />
      </Link>
    </Section>
  )
}

type DeleteResult = 'ok' | 'fail'

function SheetDemo() {
  const { show } = useToast()
  const [result, setResult] = useState<DeleteResult>('ok')
  const [sheet, setSheet] = useState<'none' | 'actions' | 'confirm'>('none')
  const close = () => setSheet('none')

  return (
    <Section title="確認視窗與動作選單">
      <DemoSelect<DeleteResult>
        label="刪除結果（延遲 1.5 秒）"
        value={result}
        onChange={setResult}
        options={[
          { value: 'ok', label: '成功' },
          { value: 'fail', label: '失敗' },
        ]}
      />
      <div className="grid grid-cols-2 gap-2">
        <Button variant="danger" onClick={() => setSheet('confirm')}>
          刪除帳戶
        </Button>
        <Button variant="secondary" onClick={() => setSheet('actions')}>
          動作選單
        </Button>
      </div>
      {sheet === 'actions' && (
        <ActionSheet
          title="國泰證券"
          onClose={close}
          actions={[
            { label: '編輯', description: '修改名稱與手續費', onSelect: () => show({ kind: 'info', title: '按了編輯' }) },
            { label: '刪除', description: '刪除後無法復原', danger: true, onSelect: () => setSheet('confirm') },
          ]}
        />
      )}
      {sheet === 'confirm' && (
        <ConfirmSheet
          title="刪除這個帳戶？"
          description="帳戶刪除後無法復原。這個帳戶沒有交易紀錄，不影響其他資料。"
          errorTitle="無法刪除帳戶"
          errorDescription="請稍後再試"
          onClose={close}
          onConfirm={async () => {
            await wait(1500)
            if (result === 'fail') throw new Error('模擬失敗')
            show({ kind: 'ok', title: '已刪除帳戶' })
          }}
        />
      )}
    </Section>
  )
}

function SheetFormDemo() {
  const [result, setResult] = useState<SubmitResult>('ok')
  const [isOpen, setIsOpen] = useState(false)

  return (
    <Section title="底部視窗表單">
      <DemoSelect<SubmitResult>
        label={SUBMIT_RESULT_LABEL}
        value={result}
        onChange={setResult}
        options={SUBMIT_RESULT_OPTIONS}
      />
      <Button className="w-full" onClick={() => setIsOpen(true)}>
        新增券商帳戶
      </Button>
      {isOpen && <AccountSheet result={result} onClose={() => setIsOpen(false)} />}
    </Section>
  )
}

const accountSchema = demoSchema.pick({ name: true })

/** 打開時才渲染，關閉後填的內容與錯誤卡都不會留到下次 */
function AccountSheet({ result, onClose }: { result: SubmitResult; onClose: () => void }) {
  const titleId = useId()
  const { show } = useToast()
  const form = useZodForm(accountSchema, { name: '' })

  const handleSubmit = async () => {
    await simulateSubmit(result)
    onClose()
    show({ kind: 'ok', title: '已新增券商帳戶' })
  }

  return (
    <BottomSheet labelledBy={titleId} onClose={form.formState.isSubmitting ? undefined : onClose}>
      <h2 id={titleId} className="mb-2 text-base font-bold">
        新增券商帳戶
      </h2>
      <Form form={form} onSubmit={handleSubmit} submitLabel="儲存" showErrorInForm onCancel={onClose}>
        <TextField name="name" label="帳戶名稱" required autoComplete="off" />
      </Form>
    </BottomSheet>
  )
}
