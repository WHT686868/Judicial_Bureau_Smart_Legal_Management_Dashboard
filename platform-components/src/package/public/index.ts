export { PublicConfigClass } from './publicConfig'

// ECharts option 统一前置处理
export const echartOptionProfixHandle = (option: any, includes?: string[]) => {
  option['backgroundColor'] = 'rgba(0,0,0,0)'
  return { ...option }
}
