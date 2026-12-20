// 组件公共工具：与平台模板 @/utils 的 getUUID 保持一致
export function getUUID(): string {
  const date = new Date()
  return `${date.getTime().toString(16)}-${Math.random().toString(16).slice(2, 10)}`
}

export function deepClone<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value
  try {
    return JSON.parse(JSON.stringify(value))
  } catch {
    return value
  }
}
