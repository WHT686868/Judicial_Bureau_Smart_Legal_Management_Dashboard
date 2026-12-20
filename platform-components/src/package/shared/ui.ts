// UI 工具层：DOM 字符串模板、弹窗与轻提示（弹窗挂载到独立 portal，避免被组件容器裁剪）
import { disposeChartsInRoot } from './charts'

let activeModal: { backdrop: HTMLElement; onClose?: () => void } | null = null
let modalPortal: HTMLElement | null = null
let toastPortal: HTMLElement | null = null
let toastRoot: HTMLElement | null = null

export function esc(value: any) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function fmt(value: any, digits?: number) {
  const num = Number(value)
  if (!Number.isFinite(num)) return '—'
  if (digits != null) return num.toFixed(digits)
  if (Number.isInteger(num)) return num.toLocaleString('zh-CN')
  return num.toFixed(1)
}

export function deltaHTML(delta: any, period = '较上期') {
  const num = Number(delta)
  if (!Number.isFinite(num) || num === 0) return `<span class="ar-change flat">${period} 持平</span>`
  if (num > 0) return `<span class="ar-change up">▲ ${Math.abs(num).toFixed(1)}</span>`
  return `<span class="ar-change down">▼ ${Math.abs(num).toFixed(1)}</span>`
}

const BADGE_MAP: Record<string, string> = {
  '红色': 'red', '橙色': 'orange', '黄色': 'yellow', '蓝色': 'blue',
  '待处置': 'red', '处置中': 'orange', '已办结': 'green',
  '待审核': 'yellow', '办理中': 'blue', '已归档': 'gray',
  '高': 'red', '中': 'orange', '低': 'green', '—': 'gray',
  '现行有效': 'green', '已废止': 'gray', '已失效': 'gray',
  '已完成': 'green', '待评估': 'orange', '已提醒': 'yellow',
  '已审查': 'green', '待审查': 'orange', '已备案': 'green', '未备案': 'red', '逾期备案': 'red',
  '已处置': 'green',
  '合格': 'green', '基本合格': 'yellow', '整改中': 'orange', '逾期': 'red',
  '已销号': 'green', '待整改': 'orange', '待核查': 'orange', '待完善': 'yellow',
  '化解滞后': 'orange', '材料待补': 'yellow', '有效': 'green', '临期': 'orange', '过期': 'red',
  '未调用信用模型': 'red', '执行中': 'blue', '已公开': 'green', '审理中': 'orange',
  '撤销重作': 'red', '确认违法': 'red', '维持': 'green', '调解和解': 'green', '已整改': 'green'
}

export function badge(text: any, forceType?: string) {
  const type = forceType || BADGE_MAP[text] || 'gray'
  return `<span class="badge badge-${type}">${esc(text)}</span>`
}

export function lightDot(light: string, label?: string) {
  const cls = light === 'green' ? 'light-green' : light === 'yellow' ? 'light-yellow' : 'light-red'
  return `<span class="ar-light"><i class="light-dot ${cls}"></i>${esc(label || '')}</span>`
}

export function disposeChartsIn(root: ParentNode | null | undefined) {
  disposeChartsInRoot(root)
}

function ensureModalPortal() {
  if (modalPortal && modalPortal.isConnected) return modalPortal
  modalPortal = document.createElement('div')
  modalPortal.className = 'legal-cockpit-scope legal-cockpit-portal legal-cockpit-modal-portal'
  modalPortal.setAttribute('data-legal-portal', 'modal')
  document.body.appendChild(modalPortal)
  return modalPortal
}

function ensureToastRoot() {
  if (toastPortal && toastPortal.isConnected && toastRoot && toastRoot.isConnected) return toastRoot
  toastPortal = document.createElement('div')
  toastPortal.className = 'legal-cockpit-scope legal-cockpit-portal legal-cockpit-toast-portal'
  toastPortal.setAttribute('data-legal-portal', 'toast')
  toastRoot = document.createElement('div')
  toastRoot.className = 'toast-root'
  toastPortal.appendChild(toastRoot)
  document.body.appendChild(toastPortal)
  return toastRoot
}

export function closeModal() {
  if (!activeModal) return
  const current = activeModal
  activeModal = null
  disposeChartsIn(current.backdrop)
  current.backdrop.remove()
  if (typeof current.onClose === 'function') current.onClose()
}

export function openModal(options: any) {
  closeModal()
  const backdrop = document.createElement('div')
  backdrop.className = 'modal-backdrop'
  const widthClass = options.width === 'wide' ? ' wide' : options.width === 'narrow' ? ' narrow' : ''
  backdrop.innerHTML = `
    <div class="modal${widthClass}" role="dialog" aria-modal="true">
      <header class="modal-head">
        <div>
          <h3>${esc(options.title || '')}</h3>
          ${options.subtitle ? `<p>${esc(options.subtitle)}</p>` : ''}
        </div>
        <button class="modal-close" type="button" aria-label="关闭">×</button>
      </header>
      <div class="modal-body">${options.html || ''}</div>
    </div>
  `
  ensureModalPortal().appendChild(backdrop)
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) closeModal()
  })
  backdrop.querySelector('.modal-close')?.addEventListener('click', closeModal)
  activeModal = { backdrop, onClose: options.onClose }
  return {
    root: backdrop,
    body: backdrop.querySelector('.modal-body') as HTMLElement,
    close: closeModal
  }
}

export function toast(message: string) {
  const root = ensureToastRoot()
  const item = document.createElement('div')
  item.className = 'toast'
  item.textContent = message
  root.appendChild(item)
  window.setTimeout(() => item.remove(), 2600)
}

export function debounce(fn: (...args: any[]) => void, delay = 200) {
  let timer: any = null
  return (...args: any[]) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), delay)
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && activeModal) closeModal()
  })
}
