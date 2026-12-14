import { useEffect, useRef } from 'react'
import { echarts, type EChartOption } from '@/lib/echarts'

interface EChartProps {
  option: EChartOption
  /** 給螢幕閱讀器的圖表說明 */
  label: string
  className?: string
}

/** 用到的頁面請以 React.lazy 延後載入，ECharts 才不會進首頁的主要檔案 */
export default function EChart({ option, label, className = 'h-64 w-full' }: EChartProps) {
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = container.current
    if (!element) return
    const chart = echarts.init(element)
    const observer = new ResizeObserver(() => chart.resize())
    observer.observe(element)
    return () => {
      observer.disconnect()
      chart.dispose()
    }
  }, [])

  useEffect(() => {
    const element = container.current
    if (element) echarts.getInstanceByDom(element)?.setOption(option, { notMerge: true })
  }, [option])

  return <div ref={container} role="img" aria-label={label} className={className} />
}
