// ECharts 适配层：平台基座通过 AMD externals 提供 echarts（5.5.0）
import * as echarts from 'echarts'

export const COLORS = {
  text: '#dcecff',
  muted: '#8ca9c6',
  dim: '#6c8baa',
  cyan: '#4fe1ff',
  blue: '#3f8dff',
  green: '#2fe0a8',
  yellow: '#ffc857',
  orange: '#ff9848',
  red: '#ff5f73',
  purple: '#9b8cff',
  grid: 'rgba(88, 150, 225, 0.12)'
}

export function tooltipStyle(extra: Record<string, any> = {}) {
  return {
    backgroundColor: 'rgba(6, 24, 48, 0.96)',
    borderColor: 'rgba(80, 175, 255, 0.42)',
    borderWidth: 1,
    padding: [6, 9],
    textStyle: { color: '#dcecff', fontSize: 11 },
    extraCssText: 'box-shadow: 0 6px 22px rgba(0,0,0,.45); border-radius: 3px;',
    ...extra
  }
}

// 组件拖拽缩放时自适应
export function bindResizeObserver(el: HTMLElement, chart: any) {
  if (!el || !chart || typeof ResizeObserver === 'undefined') return
  const observer = new ResizeObserver(() => {
    if (!chart.isDisposed?.() && el.isConnected && el.clientWidth > 0 && el.clientHeight > 0) {
      chart.resize()
    }
  })
  observer.observe(el)
  chart.__legalResizeObserver = observer
}

export function releaseChart(chart: any) {
  if (!chart) return
  const observer = chart.__legalResizeObserver
  if (observer) {
    try { observer.disconnect() } catch (error) { /* ignore */ }
    chart.__legalResizeObserver = null
  }
  if (!chart.isDisposed()) chart.dispose()
}

export function initChart(el: HTMLElement, option: Record<string, any>) {
  if (!el) return null
  const existing = echarts.getInstanceByDom(el)
  if (existing && !existing.isDisposed()) {
    releaseChart(existing)
  }
  const chart = echarts.init(el, null, { renderer: 'canvas' })
  chart.setOption({
    textStyle: { fontFamily: '"Microsoft YaHei", "PingFang SC", sans-serif' },
    animationDuration: 650,
    animationDurationUpdate: 450,
    ...option
  })
  bindResizeObserver(el, chart)
  return chart
}

export function resizeCharts(root?: ParentNode | null) {
  const scope: ParentNode = root || document
  scope.querySelectorAll('.mini-chart, .modal-chart, .map-chart').forEach((el) => {
    const chart = echarts.getInstanceByDom(el as HTMLElement)
    if (chart && !chart.isDisposed() && (el as HTMLElement).clientWidth > 0) chart.resize()
  })
}

export function disposeChartsInRoot(root: ParentNode | null | undefined) {
  if (!root) return
  root.querySelectorAll('.mini-chart, .modal-chart, .map-chart, [data-echart]').forEach((el) => {
    const chart = echarts.getInstanceByDom(el as HTMLElement)
    if (chart && !chart.isDisposed()) releaseChart(chart)
  })
}

export function gradient(from: string, to: string, vertical = true) {
  return new echarts.graphic.LinearGradient(0, 0, vertical ? 0 : 1, vertical ? 1 : 0, [
    { offset: 0, color: from },
    { offset: 1, color: to }
  ])
}

export { echarts }
