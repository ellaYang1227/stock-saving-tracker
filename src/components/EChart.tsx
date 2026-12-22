import { useEffect, useRef } from 'react'
import { echarts, type EChartOption } from '@/lib/echarts'

interface EChartProps {
  option: EChartOption
  /** 給螢幕閱讀器的圖表說明 */
  label: string
  className?: string
}

/**
 * 延後載入（React.lazy）可以讓 ECharts 不進首頁的主要檔案，但別的視窗更新後，留在舊版的視窗會載入失敗。
 * 第一個圖表頁要先補上載入失敗的處理才能延後載入（README〈PWA 更新〉；
 * https://github.com/ellaYang1227/stock-saving-tracker/issues/12〈驗收條件〉AC4）
 */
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
