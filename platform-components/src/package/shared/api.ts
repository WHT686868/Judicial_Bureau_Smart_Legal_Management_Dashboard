// 数据访问层：
// - 默认读取各组件内置 data.json 演示数据
// - 配置了 apiBase 或 apiPaths 后切换为实时后端接口，可按配置携带 Token 鉴权请求头、超时与子模块接口覆盖
export interface MockBundle {
  overview?: any
  governance?: Record<string, any>
  enforcement?: Record<string, any>
  dispute?: Record<string, any>
  assessment?: Record<string, any>
  events?: any[]
  [key: string]: any
}

export interface DataSourceOption {
  apiBase?: string
  token?: string
  tokenParamKey?: string
  authHeader?: string
  authPrefix?: string
  timeout?: number
  apiPaths?: string | Record<string, string>
  [key: string]: any
}

const DEFAULT_TIMEOUT = 12000

let mockData: MockBundle = {}
let optionRef: DataSourceOption = { apiBase: '' }
let platformRef: any = null

// 面板数据覆盖：前端直接配置的 JSON 数据（对象或字符串）优先于内置 data.json
function parseDataOverride(raw: any): MockBundle | null {
  if (!raw) return null
  if (typeof raw === 'string') {
    const text = raw.trim()
    if (!text) return null
    try {
      const parsed = JSON.parse(text)
      return parsed && typeof parsed === 'object' ? parsed : null
    } catch (error) {
      console.warn('[legal-cockpit] dataOverride 不是合法 JSON，已忽略并回退内置数据：', error)
      return null
    }
  }
  return typeof raw === 'object' ? (raw as MockBundle) : null
}

export function configureData(mock?: MockBundle | null, optionOrBase?: DataSourceOption | string | null, ctx?: any) {
  if (typeof optionOrBase === 'string' || optionOrBase == null) {
    optionRef = { apiBase: optionOrBase || '' }
  } else {
    optionRef = optionOrBase
  }
  const override = parseDataOverride(optionRef ? (optionRef as any).dataOverride : '')
  mockData = override || mock || {}
  platformRef = ctx && ctx.platform ? ctx.platform : null
}

function optionText(key: string): string {
  const value = optionRef ? (optionRef as any)[key] : ''
  return value == null ? '' : String(value).trim()
}

export function getApiBase() {
  return optionText('apiBase').replace(/\/+$/, '')
}

export function getMockData() {
  return mockData
}

// 解析子模块接口覆盖配置（支持 JSON 字符串或对象）
export function getApiPaths(): Record<string, string> {
  const raw = optionRef ? optionRef.apiPaths : ''
  if (!raw) return {}
  if (typeof raw === 'string') {
    const text = raw.trim()
    if (!text) return {}
    try {
      const parsed = JSON.parse(text)
      return parsed && typeof parsed === 'object' ? parsed : {}
    } catch (error) {
      console.warn('[legal-cockpit] apiPaths 不是合法 JSON，已忽略该配置：', error)
      return {}
    }
  }
  return typeof raw === 'object' ? (raw as Record<string, string>) : {}
}

// Token 解析：优先使用组件配置的 token；留空时从平台全局参数（默认 token，可由基座/父页面注入）读取
export function resolveToken(): string {
  const direct = optionText('token')
  if (direct) return direct
  const paramKey = optionText('tokenParamKey') || 'token'
  const gp = platformRef && platformRef.globalParams
  if (!gp) return ''
  try {
    if (typeof gp.getParam === 'function') {
      const value = gp.getParam(paramKey)
      if (value) return String(value).trim()
    }
    if (gp.params && gp.params[paramKey]) return String(gp.params[paramKey]).trim()
  } catch (error) { /* ignore */ }
  return ''
}

// 鉴权请求头：默认 Authorization: Bearer <token>，前缀留空则直接携带 token
export function buildAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const token = resolveToken()
  if (token) {
    const headerName = optionText('authHeader') || 'Authorization'
    const prefix = optionText('authPrefix')
    headers[headerName] = prefix ? `${prefix} ${token}` : token
  }
  return headers
}

function isRemoteEnabled() {
  return Boolean(getApiBase()) || Object.keys(getApiPaths()).length > 0
}

function withQuery(path: string, params: Record<string, string>) {
  const keys = Object.keys(params)
  if (!keys.length) return path
  const query = keys.map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`).join('&')
  return path.includes('?') ? `${path}&${query}` : `${path}?${query}`
}

// 组装请求地址：支持 apiPaths 覆盖 + {module} 等占位符替换 + 自动追加查询参数 + apiBase 前缀（绝对地址不拼接）
function buildUrl(key: string, defaultPath: string, params?: Record<string, string>) {
  const overrides = getApiPaths()
  let path = overrides[key] ? String(overrides[key]) : defaultPath
  if (params) {
    let replaced = false
    Object.keys(params).forEach((paramKey) => {
      const placeholder = `{${paramKey}}`
      if (path.includes(placeholder)) {
        path = path.split(placeholder).join(encodeURIComponent(params[paramKey]))
        replaced = true
      }
    })
    if (replaced) {
      // 已通过占位符注入参数，不再重复追加
    } else {
      const missing: Record<string, string> = {}
      Object.keys(params).forEach((paramKey) => {
        const hasParam = new RegExp(`[?&]${paramKey}=`).test(path)
        if (!hasParam) missing[paramKey] = params[paramKey]
      })
      path = withQuery(path, missing)
    }
  }
  const base = getApiBase()
  if (base && !/^https?:\/\//i.test(path)) {
    return `${base}/${path.replace(/^\/+/, '')}`
  }
  return path
}

export async function fetchJson(url: string) {
  const timeout = Number(optionText('timeout')) || DEFAULT_TIMEOUT
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = controller ? setTimeout(() => controller.abort(), timeout) : null
  try {
    const response = await fetch(url, {
      headers: buildAuthHeaders(),
      signal: controller ? controller.signal : undefined
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const payload = await response.json()
    if (!payload.success) throw new Error(payload.message || '接口返回异常')
    return payload.data
  } finally {
    if (timer) clearTimeout(timer)
  }
}

async function requestData(
  key: string,
  defaultPath: string,
  params: Record<string, string> | undefined,
  fallback: () => any
) {
  if (!isRemoteEnabled()) return fallback()
  const url = buildUrl(key, defaultPath, params)
  try {
    return await fetchJson(url)
  } catch (error) {
    console.warn(`[legal-cockpit] 接口请求失败，已回退组件内置演示数据：${url}`, error)
    return fallback()
  }
}

export function getOverview(fallback?: any) {
  const local = fallback !== undefined ? fallback : (mockData.overview || mockData)
  return requestData('overview', '/api/overview', undefined, () => local)
}

export function getGovernance(moduleName: string) {
  return requestData(
    'governance',
    '/api/governance',
    { module: moduleName },
    () => (mockData.governance || {})[moduleName]
  )
}

export function getDispute(section: string) {
  return requestData(
    'dispute',
    '/api/dispute',
    { section },
    () => (mockData.dispute || {})[section]
  )
}

export function getEnforcement(section: string) {
  return requestData(
    'enforcement',
    '/api/enforcement',
    { section },
    () => (mockData.enforcement || {})[section]
  )
}

export function getRanking(unitType: string, period: string) {
  return requestData(
    'assessment.ranking',
    '/api/assessment/ranking',
    { unitType, period },
    () => ((mockData.assessment || {}).rankings || {})[`${unitType}:${period}`]
  )
}

export function getUnitProfile(name: string) {
  return requestData(
    'assessment.unit',
    '/api/assessment/unit',
    { name },
    () => ((mockData.assessment || {}).profiles || {})[name]
  )
}

export function getPublicity() {
  return requestData('assessment.publicity', '/api/assessment/publicity', undefined, () => (mockData.assessment || {}).publicity)
}

export function getRiskAnalysis() {
  return requestData('assessment.risk', '/api/assessment/risk', undefined, () => (mockData.assessment || {}).risk)
}

export function getRectification() {
  return requestData('assessment.rectification', '/api/assessment/rectification', undefined, () => (mockData.assessment || {}).rectification)
}

export function getAssessmentUnits() {
  return requestData('assessment.units', '/api/assessment/units', undefined, () => (mockData.assessment || {}).units || [])
}
