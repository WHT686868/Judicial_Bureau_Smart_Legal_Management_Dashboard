// 平台公共类型声明（精简自 yitu_base_components）
export enum ChartFrameEnum {
  ECHARTS = 'echarts',
  NAIVE_UI = 'naiveUI',
  COMMON = 'common',
  STATIC = 'static',
  MAP = 'map'
}

export enum PackagesCategoryEnum {
  CHARTS = 'Charts',
  TABLES = 'Tables',
  INFORMATIONS = 'Informations',
  DECORATES = 'Decorates'
}

export type ConfigType = {
  key: string
  chartKey: string
  conKey: string
  title: string
  category?: string
  categoryName?: string
  package?: string
  chartFrame?: ChartFrameEnum
  image?: string
  version?: string
  noScale?: boolean
}

export interface newAttrInter {
  sortStyle: string
  emptyHide: boolean
  borderPosition: string
  themeColor: {
    useGlobalColor: boolean
    selfTheme: {
      color: string[]
      value: string
    }
  }
  [T: string]: any
}

export interface StatusType {
  lock: boolean
  hide: boolean
}

export enum BaseEvent {
  ON_CLICK = 'click',
  ON_DBL_CLICK = 'dblclick',
  ON_MOUSE_ENTER = 'mouseenter',
  ON_MOUSE_LEAVE = 'mouseleave'
}

export enum EventLife {
  VNODE_MOUNTED = 'vnodeMounted',
  VNODE_BEFORE_MOUNT = 'vnodeBeforeMount'
}

export interface PublicConfigType {
  id: string
  isGroup: boolean
  attr: { x: number; y: number; w: number; h: number; zIndex: number; offsetX: number; offsetY: number }
  styles: { [key: string]: any }
  filter?: string
  status: StatusType
  events: {
    baseEvent: { [key in BaseEvent]?: string }
    advancedEvents: { [key in EventLife]?: string }
  }
  newAttr?: newAttrInter
}

export interface CreateComponentType extends PublicConfigType {
  key: string
  chartConfig: ConfigType
  option: any
  event?: Array<{ name: string; fnName: string }>
}
