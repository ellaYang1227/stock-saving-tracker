import type { HTMLAttributes } from 'react'

/** 卡片外觀：圓角 20px、細框、半透明底，淺色有淡藍陰影；內距與外距由呼叫端給 */
export function Card({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`rounded-[20px] border border-line bg-surface-card shadow-card backdrop-blur-md ${className}`} {...rest} />
  )
}
