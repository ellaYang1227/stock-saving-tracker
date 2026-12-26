import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FormProvider, useForm } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import { SwitchField } from '@/components/form/SwitchField'

function renderSwitch(isOn: boolean, props: { lockedOn?: boolean; hint?: string } = {}) {
  function SwitchForm() {
    const form = useForm({ defaultValues: { isDefault: isOn } })
    return (
      <FormProvider {...form}>
        <SwitchField name="isDefault" label="設為預設帳戶" {...props} />
      </FormProvider>
    )
  }
  render(<SwitchForm />)
  return screen.getByRole('switch', { name: '設為預設帳戶' })
}

describe('開關', () => {
  it('按了會切換；沒有說明時不關聯', async () => {
    const toggle = renderSwitch(false)
    expect(toggle).not.toHaveAttribute('aria-describedby')
    await userEvent.setup().click(toggle)
    expect(toggle).toBeChecked()
  })

  it('不能關的開關按了沒有作用，說明和開關關聯', async () => {
    const toggle = renderSwitch(true, { lockedOn: true, hint: '不能關的原因' })
    expect(toggle).toHaveAccessibleDescription('不能關的原因')
    await userEvent.setup().click(toggle)
    expect(toggle).toBeChecked()
  })
})
