// 平台枚举（运行时常量，避免直接导入 .d.ts 中的声明）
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

export enum ChatCategoryEnum {
  BAR = 'Bars',
  PIE = 'Pies',
  LINE = 'Lines',
  SCATTER = 'Scatters',
  MAP = 'Maps',
  MORE = 'Mores',
  BORDER = 'Borders',
  DECORATE = 'Decorates',
  TEXT = 'Texts',
  ELEMENT = 'Elements'
}

export enum ChatCategoryEnumName {
  BAR = '柱状图',
  PIE = '饼图',
  LINE = '折线图',
  SCATTER = '散点图',
  MAP = '地图',
  MORE = '更多',
  BORDER = '边框',
  DECORATE = '装饰',
  TEXT = '文字',
  ELEMENT = '元素'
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
