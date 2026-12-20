import { PublicConfigClass, echartOptionProfixHandle } from '@/package/public'
import type { CreateComponentType } from '@/package/index.d'
import { deepClone } from '@/utils'
import { LegalMapPanelConfig } from './index'

// 自定义交互事件（在组件管理后台的事件配置中可选择）
const cusEvent: Array<{ name: string; fnName: string }> = [
  { name: '组件加载完成', fnName: 'finishedFn' },
  { name: '点击镇街', fnName: 'clickTown' }
]

export const option = {
  title: '',
  tag: '',
  apiBase: '',
  // Token 鉴权：token 留空时从平台全局参数 tokenParamKey 读取
  token: '',
  tokenParamKey: 'token',
  authHeader: 'Authorization',
  authPrefix: 'Bearer',
  timeout: 12000,
  // 子模块接口覆盖（JSON 字符串，可留空）
  apiPaths: '',
  // 面板数据覆盖（JSON 字符串或对象，前端直接配置数据时使用，优先于内置 data.json）
  dataOverride: '',
  minHeight: 360,
  allDatas: [] as any[],
  datasetParamsMaps: {
    interactiveParams: undefined
  }
}

export default class Config extends PublicConfigClass implements CreateComponentType {
  public key = LegalMapPanelConfig.key
  public chartConfig = deepClone(LegalMapPanelConfig)
  // 组件配置项（由平台配置面板修改并持久化）
  public option = echartOptionProfixHandle(option, [])
  public event = cusEvent
}
