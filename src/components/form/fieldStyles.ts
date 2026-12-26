export type FieldSize = 'md' | 'sm'

/** 欄位共用的外框樣式：預設 46px、sm 36px，字級都是 16px；聚焦樣式在 src/index.css 的 .field-control */
export const fieldControlClass = (size: FieldSize) =>
  `field-control block w-full rounded-xl border border-line bg-surface-card px-3 text-base text-ink placeholder:text-mute outline-none dark:bg-surface ${
    size === 'sm' ? 'h-9' : 'h-[46px]'
  } aria-invalid:border-up`
