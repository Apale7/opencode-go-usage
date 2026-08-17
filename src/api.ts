import type { QueryResult, RequestMode, Settings } from './types'
import { parseUsageResponse } from './utils/parse'

export const API_DIRECT = 'https://opencode.ai/zen/go/v1/usage'
export const REQUEST_TIMEOUT_MS = 20000

/** 构造非自动模式的请求 URL；auto 模式返回 null（由 fetchUsage 走回退链） */
export function buildUrl(mode: RequestMode, proxyUrl: string): string | null {
  switch (mode) {
    case 'sameorigin':
      return '/api/usage'
    case 'direct':
      return API_DIRECT
    case 'custom': {
      if (!proxyUrl.trim()) return null
      if (proxyUrl.includes('{url}')) return proxyUrl.replace('{url}', encodeURIComponent(API_DIRECT))
      // {path}：路径前缀模式，如 https://example.com/opencode-api{path} → …/opencode-api/usage
      if (proxyUrl.includes('{path}')) return proxyUrl.replace('{path}', '/usage')
      // 兼容旧写法：无占位符时拼接完整编码 URL
      return proxyUrl + encodeURIComponent(API_DIRECT)
    }
    default:
      return null
  }
}

async function fetchWithTimeout(url: string, key: string, timeoutMs: number): Promise<Response> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    return await fetch(url, {
      headers: { Authorization: `Bearer ${key}` },
      signal: ctrl.signal,
      cache: 'no-store',
    })
  } finally {
    clearTimeout(t)
  }
}

function errorOf(e: unknown, timeoutMs: number): string {
  if (e instanceof DOMException && e.name === 'AbortError') {
    return `请求超时 (${timeoutMs / 1000}s)`
  }
  return `请求失败: ${e instanceof Error ? e.message : String(e)}`
}

async function tryFetch(url: string, key: string): Promise<QueryResult> {
  try {
    const resp = await fetchWithTimeout(url, key, REQUEST_TIMEOUT_MS)
    const r = await parseUsageResponse(resp)
    if (r.ok) return { ok: true, data: r.data, via: url, at: new Date().toISOString() }
    return { ok: false, error: r.error, via: url, at: new Date().toISOString() }
  } catch (e) {
    return { ok: false, error: errorOf(e, REQUEST_TIMEOUT_MS), at: new Date().toISOString() }
  }
}

/**
 * 查询单个 Key 的用量。
 * auto 模式按顺序尝试：同源代理(/api/usage) → 直连 → 自定义代理，
 * 返回第一个成功结果；全部失败时汇总各环节错误。
 */
export function fetchUsage(key: string, settings: Settings): Promise<QueryResult> {
  const mode = settings.mode
  if (mode !== 'auto') {
    const url = buildUrl(mode, settings.proxyUrl)
    if (!url) return Promise.resolve({ ok: false, error: '设置无效：自定义代理未填写模板', at: new Date().toISOString() })
    return tryFetch(url, key)
  }

  const chain: Array<{ url: string; label: string }> = []
  if (typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:')) {
    chain.push({ url: '/api/usage', label: '同源代理' })
  }
  chain.push({ url: API_DIRECT, label: '直连' })
  if (settings.proxyUrl.trim()) {
    const u = buildUrl('custom', settings.proxyUrl)
    if (u) chain.push({ url: u, label: '自定义代理' })
  }

  const errors: string[] = []
  let i = 0
  const next = (): Promise<QueryResult> => {
    if (i >= chain.length) {
      return Promise.resolve({ ok: false, error: `所有请求方式均失败：${errors.join('；') || '未知错误'}`, at: new Date().toISOString() })
    }
    const item = chain[i++]
    return tryFetch(item.url, key).then((r) => {
      if (r.ok) return r
      errors.push(`${item.label}: ${r.error}`)
      return next()
    })
  }
  return next()
}
