import { getUUID, deepClone } from '@/utils'
import { chartInitConfig, chartInitNewAttrConfig } from '../config/const'
import { BaseEvent, EventLife } from '../enums'
import type { PublicConfigType, newAttrInter } from '../index.d'

// 与平台模板 PublicConfigClass 一致的组件实例基类
export class PublicConfigClass implements PublicConfigType {
  public id = getUUID()
  public isGroup = false
  public attr = { ...chartInitConfig, zIndex: -1 }
  public styles = {
    filterShow: false,
    hueRotate: 0,
    saturate: 1,
    contrast: 1,
    brightness: 1,
    opacity: 100,
    rotateZ: 0,
    rotateX: 0,
    rotateY: 0,
    skewX: 0,
    skewY: 0,
    blendMode: 'normal',
    animations: [],
    perspective: 1000
  }
  public status = { lock: false, hide: false }
  public filter = undefined
  public events = {
    baseEvent: {
      [BaseEvent.ON_CLICK]: undefined,
      [BaseEvent.ON_DBL_CLICK]: undefined,
      [BaseEvent.ON_MOUSE_ENTER]: undefined,
      [BaseEvent.ON_MOUSE_LEAVE]: undefined
    },
    advancedEvents: {
      [EventLife.VNODE_MOUNTED]: undefined,
      [EventLife.VNODE_BEFORE_MOUNT]: undefined
    }
  }
  public newAttr: newAttrInter = deepClone(chartInitNewAttrConfig)
}
