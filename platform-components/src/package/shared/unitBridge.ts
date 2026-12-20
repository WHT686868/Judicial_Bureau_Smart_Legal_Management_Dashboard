// 单位法治档案跨组件打开桥：
// 1) 优先调用当前上下文的 openUnitProfile（如考评组件自身）
// 2) 其次调用已挂载的考评组件注册的全局入口 window.__LEGAL_OPEN_UNIT__
// 3) 最后通过平台全局参数 + 事件总线广播，并给出轻提示
import { toast } from './ui'
import type { CockpitCtx } from './bridge'

declare global {
  interface Window {
    __LEGAL_OPEN_UNIT__?: (name: string, ctx?: CockpitCtx) => any
  }
}

export function openUnitProfileFromBridge(name: string, ctx: CockpitCtx) {
  if (!name) return
  if (ctx && typeof ctx.openUnitProfile === 'function') {
    ctx.openUnitProfile(name)
    return
  }
  if (typeof window !== 'undefined' && typeof window.__LEGAL_OPEN_UNIT__ === 'function') {
    window.__LEGAL_OPEN_UNIT__(name, ctx)
    return
  }
  try {
    ctx.platform.globalParams.setParam('selectedUnit', name)
    ctx.platform.bus.emit('unit:select', { name, source: 'bridge' })
    ctx.platform.bus.emit('cockpit:open-unit', { name })
  } catch (error) { /* ignore */ }
  toast(`已广播单位「${name}」档案查看事件（需与考评晾晒组件配合展示）`)
}
