export type FieldSize = 'md' | 'sm'

/** 欄位共用的外框樣式：預設 46px、sm 36px，字級都是 16px；聚焦藍綠、錯誤紅，光暈 22% */
export const fieldControlClass = (size: FieldSize) =>
  `block w-full rounded-xl border border-line bg-surface-card px-3 text-base text-ink outline-none dark:bg-surface ${
    size === 'sm' ? 'h-9' : 'h-[46px]'
  } focus:border-acc focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--acc)_22%,transparent)] aria-invalid:border-up aria-invalid:focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--up)_22%,transparent)]`
