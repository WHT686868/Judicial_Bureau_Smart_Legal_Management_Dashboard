// 默认配置参数（与平台模板 config/const.ts 保持一致）
export const groupTitle = '分组'

export const chartInitConfig = {
  x: 50,
  y: 50,
  w: 500,
  h: 300,
  offsetX: 0,
  offsetY: 0
}

export const chartInitNewAttrConfig = {
  sortStyle: '按原始数据',
  emptyHide: false,
  borderPosition: '顶部',
  themeColor: {
    useGlobalColor: true,
    selfTheme: {
      color: ['#04bcfa', '#0454cb', '#056ff1', '#47dea2', '#16b8d6', '#f1b736'],
      value: 'technology'
    }
  },
  xAxisLabelType: 'all',
  xAxisLabelCount: 5,
  showXaxisName: true,
  showYaxisName: true,
  legendPostion: '顶部居左',
  legendPadding: 0
}
