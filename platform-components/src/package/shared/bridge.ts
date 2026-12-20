// 平台能力适配桥：
// - 优先使用基座注入的 props.globalParams / props.bus（全局参数、自定义事件总线）
// - 独立预览（未注入）时自动回退为本地共享实现，保证多组件之间仍可联动
import { esc } from './ui'

export interface GlobalParamsLike {
  params: Record<string, any>
  setParam: (key: string, value: any) => void
  getParam?: (key: string) => any
  removeParam: (key: string) => void
  watch?: (key: string, callback: (value: any) => void, options?: any) => any
}

export interface BusLike {
  on: (eventName: string, callback: (data: any) => void) => any
  off?: (eventName: string, callback?: (data: any) => void) => void
  emit: (eventName: string, data?: any) => void
}

export interface PlatformLike {
  globalParams: GlobalParamsLike
  bus: BusLike
  store?: any
}

export interface CockpitCtx {
  platform: PlatformLike
  emit: (eventName: string, payload?: any) => void
  option: Record<string, any>
  openUnitProfile?: (name: string) => void
}

/* ---------------- 本地回退平台（与《全局参数、自定义事件、组件状态库》用法一致） ---------------- */

let fallbackPlatform: PlatformLike | null = null

export function getFallbackPlatform(): PlatformLike {
  if (fallbackPlatform) return fallbackPlatform
  const params: Record<string, any> = {}
  const paramWatchers = new Map<string, Array<(value: any) => void>>()
  const eventListeners = new Map<string, Array<(data: any) => void>>()
  const pendingEvents = new Map<string, any>()

  const globalParams: GlobalParamsLike = {
    params,
    setParam(key, value) {
      params[key] = value
      ;(paramWatchers.get(key) || []).forEach((callback) => {
        try { callback(value) } catch (error) { console.error('[globalParams] watcher error:', error) }
      })
    },
    getParam(key) {
      return params[key]
    },
    removeParam(key) {
      if (Object.prototype.hasOwnProperty.call(params, key)) {
        delete params[key]
        ;(paramWatchers.get(key) || []).forEach((callback) => {
          try { callback(undefined) } catch (error) { console.error('[globalParams] watcher error:', error) }
        })
      }
    },
    watch(key, callback, options = {}) {
      if (!paramWatchers.has(key)) paramWatchers.set(key, [])
      paramWatchers.get(key)!.push(callback)
      if (options.immediate) callback(params[key])
      return () => {
        const list = paramWatchers.get(key) || []
        paramWatchers.set(key, list.filter((item) => item !== callback))
      }
    }
  }

  const bus: BusLike = {
    on(eventName, callback) {
      if (!eventListeners.has(eventName)) eventListeners.set(eventName, [])
      eventListeners.get(eventName)!.push(callback)
      // 支持先 emit 后 on：缓存最后一次事件并在订阅时回放
      if (pendingEvents.has(eventName)) {
        const cached = pendingEvents.get(eventName)
        pendingEvents.delete(eventName)
        try { callback(cached) } catch (error) { console.error('[bus] cached event error:', error) }
      }
      return () => bus.off?.(eventName, callback)
    },
    off(eventName, callback) {
      if (!callback) {
        eventListeners.delete(eventName)
        pendingEvents.delete(eventName)
        return
      }
      const list = (eventListeners.get(eventName) || []).filter((item) => item !== callback)
      if (list.length) eventListeners.set(eventName, list)
      else eventListeners.delete(eventName)
    },
    emit(eventName, data) {
      const list = eventListeners.get(eventName)
      if (list && list.length) {
        list.slice().forEach((callback) => {
          try { callback(data) } catch (error) { console.error('[bus] listener error:', error) }
        })
      } else {
        pendingEvents.set(eventName, data)
      }
    }
  }

  const sharedState: Record<string, any> = {}
  fallbackPlatform = {
    globalParams,
    bus,
    store: {
      get(key: string, fallback?: any) {
        return Object.prototype.hasOwnProperty.call(sharedState, key) ? sharedState[key] : fallback
      },
      set(key: string, value: any) {
        sharedState[key] = value
      }
    }
  }
  return fallbackPlatform
}

/* ---------------- 平台 props 适配 ---------------- */

function adaptGlobalParams(gp: any, fallback: GlobalParamsLike): GlobalParamsLike {
  if (!gp) return fallback
  const mirror: Record<string, any> = gp.params || {}
  return {
    params: mirror,
    getParam(key: string) {
      if (typeof gp.getParam === 'function') {
        try { return gp.getParam(key) } catch (error) { return mirror[key] }
      }
      return mirror[key]
    },
    setParam(key: string, value: any) {
      mirror[key] = value
      if (typeof gp.setParam === 'function') gp.setParam(key, value)
      else fallback.setParam(key, value)
    },
    removeParam(key: string) {
      delete mirror[key]
      if (typeof gp.removeParam === 'function') gp.removeParam(key)
      else fallback.removeParam(key)
    },
    watch(key: string, callback: (value: any) => void, options?: any) {
      if (typeof gp.watch === 'function') return gp.watch(key, callback, options)
      return fallback.watch ? fallback.watch(key, callback, options) : undefined
    }
  }
}

function adaptBus(bus: any, fallback: BusLike): BusLike {
  if (!bus) return fallback
  return {
    on(eventName: string, callback: (data: any) => void) {
      if (typeof bus.on === 'function') return bus.on(eventName, callback)
      return fallback.on(eventName, callback)
    },
    off(eventName: string, callback?: (data: any) => void) {
      if (typeof bus.off === 'function') bus.off(eventName, callback)
      else fallback.off?.(eventName, callback)
    },
    emit(eventName: string, data?: any) {
      if (typeof bus.emit === 'function') bus.emit(eventName, data)
      else fallback.emit(eventName, data)
    }
  }
}

export function createBridgePlatform(props: any): PlatformLike {
  const fallback = getFallbackPlatform()
  const hasInjected = props && (props.globalParams || props.bus)
  if (!hasInjected) return fallback
  return {
    globalParams: adaptGlobalParams(props.globalParams, fallback.globalParams),
    bus: adaptBus(props.bus, fallback.bus),
    store: props.store || fallback.store
  }
}

export function getGlobalParam(ctx: CockpitCtx, key: string) {
  const gp = ctx.platform.globalParams
  if (typeof gp.getParam === 'function') {
    try {
      const value = gp.getParam(key)
      if (value !== undefined) return value
    } catch (error) { /* ignore */ }
  }
  return gp.params ? gp.params[key] : undefined
}

export function createCockpitContext(props: any, emit: (event: string, payload?: any) => void): CockpitCtx {
  const option = (props && props.chartConfig && props.chartConfig.option) || {}
  const ctx: CockpitCtx = {
    platform: createBridgePlatform(props),
    emit: (eventName: string, payload?: any) => {
      try { emit(eventName, payload) } catch (error) { /* ignore */ }
    },
    option
  }
  return ctx
}

// 配置面板中的标题、标签覆盖默认文案
export function applyPanelOverrides(root: ParentNode | null | undefined, option: any) {
  if (!root || !option) return
  const head = root.querySelector('.panel-head')
  if (!head) return
  const title = String(option.title || '').trim()
  const tag = String(option.tag || '').trim()
  if (title) {
    const h2 = head.querySelector('h2')
    if (h2) h2.innerHTML = `<i class="head-mark"></i>${esc(title)}`
  }
  if (tag) {
    const tagEl = head.querySelector('.panel-tag')
    if (tagEl) tagEl.textContent = tag
  }
}
