import { esc, lightDot } from './ui'
import { tooltipStyle, echarts, bindResizeObserver, releaseChart } from './charts'
import { getGlobalParam } from './bridge'
import dazuGeo from './dazu-500111.json'

let selectedTownName = '龙岗街道'

const LIGHT_COLOR: Record<string, string> = { green: '#2fe0a8', yellow: '#ffc857', red: '#ff5f73' }

export function renderMap(container: HTMLElement, data: any, ctx: any) {
  const towns = (data.map && data.map.towns) || []
  selectedTownName = getGlobalParam(ctx, 'selectedTown') || '龙岗街道'
  if (!towns.some((item) => item.name === selectedTownName)) selectedTownName = towns[0] ? towns[0].name : ''
  if (selectedTownName) ctx.platform.globalParams.setParam('selectedTown', selectedTownName)

  container.innerHTML = `
    <header class="panel-head">
      <h2><i class="head-mark"></i>全区法治运行态势</h2>
      <span class="panel-tag">大足区 · ${towns.length} 个镇街</span>
    </header>
    <div class="panel-body map-body">
      <div class="map-legend">
        <span><i class="light-dot light-green"></i>绿灯 · 优秀</span>
        <span><i class="light-dot light-yellow"></i>黄灯 · 合格</span>
        <span><i class="light-dot light-red"></i>红灯 · 不合格</span>
        <div class="map-hint">点击镇街联动事件列表</div>
      </div>
      <div class="map-chart" id="mapChart"></div>
      <div class="map-selected" id="mapSelected"></div>
    </div>
  `

  const selectedEl = container.querySelector('#mapSelected') as HTMLElement
  const chartEl = container.querySelector('#mapChart') as HTMLElement

  function paintSelected(name: string) {
    const town = towns.find((item) => item.name === name)
    if (!town) {
      selectedEl.innerHTML = '<span class="ms-name">暂无镇街数据</span>'
      return
    }
    selectedEl.innerHTML = `
      <span class="ms-name">${esc(town.name)}</span>
      ${lightDot(town.light, town.lightLabel)}
      <span class="ms-score">${Number(town.score).toFixed(1)}</span>
      <span>分 · 排名 ${town.rank}/${towns.length}</span>
      <span class="ms-item">主要风险：<b>${esc(town.highRiskIssue || '暂无')}</b></span>
      <span class="ms-rank">已联动事件列表 ›</span>
    `
  }

  paintSelected(selectedTownName)

  if (!echarts.getMap('dazu')) {
    echarts.registerMap('dazu', dazuGeo as any)
  }

  const scatterPoints = (selectedName: string) => towns.map((town) => {
    const selected = town.name === selectedName
    const color = LIGHT_COLOR[town.light] || '#4fe1ff'
    return {
      name: town.name,
      value: [town.lon, town.lat, town.score],
      lon: town.lon,
      lat: town.lat,
      score: town.score,
      rank: town.rank,
      light: town.light,
      lightLabel: town.lightLabel,
      issue: town.highRiskIssue,
      labelShow: Boolean(town.labelShow) || selected,
      symbolSize: selected ? 16 : (town.light === 'red' ? 9 : 10.5),
      itemStyle: {
        color,
        borderColor: selected ? '#ffffff' : 'rgba(255,255,255,0.65)',
        borderWidth: selected ? 2 : 0.8,
        shadowBlur: selected ? 20 : 8,
        shadowColor: color
      },
      label: {
        show: Boolean(town.labelShow) || selected,
        formatter: '{b}',
        position: 'right',
        distance: 4,
        color: selected ? '#ffffff' : '#b9dcf5',
        fontSize: selected ? 10.5 : 9,
        fontWeight: selected ? 700 : 400,
        textBorderColor: 'rgba(2, 12, 26, 0.92)',
        textBorderWidth: 2.5
      }
    }
  })

  const topTowns = towns.filter((item) => item.score >= 92)
  const existing = echarts.getInstanceByDom(chartEl)
  if (existing && !existing.isDisposed()) releaseChart(existing)

  const chart = echarts.init(chartEl, null, { renderer: 'canvas' })
  chart.setOption({
    animationDuration: 800,
    tooltip: tooltipStyle({
      trigger: 'item',
      formatter: (params: any) => {
        const d = params.data
        if (!d || d.lon == null) return ''
        const color = LIGHT_COLOR[d.light] || '#4fe1ff'
        return `
          <div style="font-weight:700;font-size:12px;margin-bottom:4px">${esc(d.name)}</div>
          <div>综合得分：<b style="color:#5fe3ff;font-family:Consolas">${Number(d.score).toFixed(1)}</b>（排名 ${d.rank}/${towns.length}）</div>
          <div>预警灯：<span style="color:${color}">${esc(d.lightLabel)}</span></div>
          <div>主要风险：${esc(d.issue || '—')}</div>
          <div style="color:#7f9fbd;margin-top:3px">点击镇街联动事件列表</div>
        `
      }
    }),
    geo: {
      map: 'dazu',
      roam: false,
      silent: false,
      zoom: 1.05,
      layoutCenter: ['50%', '51%'],
      layoutSize: '118%',
      itemStyle: {
        areaColor: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: 'rgba(20, 82, 152, 0.62)' },
          { offset: 1, color: 'rgba(7, 34, 72, 0.82)' }
        ]),
        borderColor: 'rgba(86, 190, 255, 0.85)',
        borderWidth: 1.3,
        shadowColor: 'rgba(40, 150, 255, 0.35)',
        shadowBlur: 18
      },
      emphasis: {
        itemStyle: { areaColor: 'rgba(30, 100, 190, 0.42)' },
        label: { show: false }
      }
    },
    series: [
      {
        name: '镇街法治态势',
        type: 'scatter',
        coordinateSystem: 'geo',
        zlevel: 2,
        data: scatterPoints(selectedTownName),
        emphasis: { scale: 1.35 },
        cursor: 'pointer'
      },
      {
        name: '重点镇街',
        type: 'effectScatter',
        coordinateSystem: 'geo',
        zlevel: 1,
        silent: true,
        rippleEffect: { brushType: 'stroke', scale: 2.4, period: 4.5 },
        symbolSize: 9,
        itemStyle: { color: 'rgba(80, 200, 255, 0.55)' },
        data: topTowns.map((town) => ({ name: town.name, value: [town.lon, town.lat, town.score] }))
      }
    ]
  })
  bindResizeObserver(chartEl, chart)

  chart.on('click', (params: any) => {
    const name = params.data && params.data.name
    if (!name || !towns.some((item) => item.name === name)) return
    selectedTownName = name
    ctx.platform.globalParams.setParam('selectedTown', name)
    ctx.platform.bus.emit('unit:select', { name, source: 'map' })
    if (typeof ctx.emit === 'function') ctx.emit('clickTown', { name, score: params.data.score, light: params.data.light })
    paintSelected(name)
    chart.setOption({ series: [{ data: scatterPoints(name) }] })
  })

  return () => {
    releaseChart(chart)
  }
}
