import type { QueryResult, UsageWindow } from '../types'

/**
 * 解析批量输入的每一行。
 * 支持格式：
 *   sk-xxx                → 仅 key
 *   sk-xxx 昵称           → key + 昵称
 *   昵称 sk-xxx           → 昵称 + key
 */
export function parseKeyLines(text: string, defaultName = ''): Array<{ key: string; name: string }> {
  return String(text || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((line) => {
      const tokens = line.split(/\s+/)
      if (tokens.length >= 2 && /^sk-/i.test(tokens[0])) {
        return { key: tokens[0], name: tokens.slice(1).join(' ') }
      }
      if (tokens.length >= 2 && /^sk-/i.test(tokens[1])) {
        return { key: tokens[1], name: tokens[0] }
      }
      return { key: line, name: '' }
    })
    .map(({ key, name }) => ({ key, name: name || defaultName }))
}

/** 校验 / 规范化 localStorage 持久化状态 */
export function normalizeState(raw: unknown): {
  keys: Array<{ id: string; name: string; key: string; last?: QueryResult | null }>
  settings: { mode: 'auto' | 'sameorigin' | 'direct' | 'custom'; proxyUrl: string; autoRefresh: number }
} {
  const empty = { keys: [], settings: { mode: 'auto' as const, proxyUrl: '', autoRefresh: 0 } }
  if (!raw || typeof raw !== 'object') return empty
  const d = raw as Record<string, unknown>
  const keys = Array.isArray(d.keys)
    ? d.keys.filter((k): k is Record<string, unknown> => !!k && typeof k === 'object')
        .filter((k) => typeof k.key === 'string' && k.key.length > 0)
        .map((k) => ({
          id: typeof k.id === 'string' ? k.id : '',
          name: typeof k.name === 'string' ? k.name : '',
          key: k.key as string,
          last: (typeof k.last === 'object' && k.last !== null ? k.last : null) as QueryResult | null,
        }))
    : []
  const s = (typeof d.settings === 'object' && d.settings !== null ? d.settings : {}) as Record<string, unknown>
  const mode = ['auto', 'sameorigin', 'direct', 'custom'].includes(String(s.mode)) ? (s.mode as 'auto' | 'sameorigin' | 'direct' | 'custom') : 'auto'
  return {
    keys,
    settings: {
      mode,
      proxyUrl: typeof s.proxyUrl === 'string' ? s.proxyUrl : '',
      autoRefresh: [0, 30, 60, 300].includes(Number(s.autoRefresh)) ? Number(s.autoRefresh) : 0,
    },
  }
}

/** 解析 /zen/go/v1/usage 的 HTTP 响应 */
export function parseUsageResponse(resp: {
  status: number
  json: () => Promise<unknown>
}): Promise<{ ok: true; data: Record<string, UsageWindow> } | { ok: false; error: string }> {
  if (resp.status === 401) {
    return Promise.resolve({ ok: false, error: 'API Key 无效或已被禁用 (401)' })
  }
  return resp.json().then((j) => {
    if (j && typeof j === 'object' && (j as { type?: string }).type === 'error') {
      const e = (j as { error?: { message?: string } }).error
      return { ok: false, error: `API 返回错误: ${e?.message || '未知错误'}` }
    }
    const usage = (j as { usage?: unknown } | null)?.usage
    if (!usage || typeof usage !== 'object' || Array.isArray(usage)) {
      return { ok: false, error: '响应格式异常: 缺少 usage 字段' }
    }
    return { ok: true, data: usage as Record<string, UsageWindow> }
  })
}

/** 单个窗口是否受限 */
export function isWindowLimited(win?: UsageWindow | null): boolean {
  if (!win) return false
  const statusBad = !!win.status && win.status !== 'ok' && win.status !== 'OK'
  const pctFull = typeof win.percent === 'number' && win.percent >= 100
  return statusBad || pctFull
}

/** 单个 Key 是否受限（任一窗口受限） */
export function isKeyLimited(data?: Record<string, UsageWindow> | null): boolean {
  if (!data) return false
  return Object.values(data).some(isWindowLimited)
}
