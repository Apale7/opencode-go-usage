import type { PersistedState } from './types'

const LS_KEY = 'oug.v1'

/** v1：默认关闭自动刷新；v2：默认每分钟自动刷新 */
const SCHEMA_V = 2
const DEFAULTS = { v: SCHEMA_V, mode: 'auto', proxyUrl: '', autoRefresh: 60, theme: 'auto', sortKey: 'weekly' } as const

export function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return { keys: [], settings: { ...DEFAULTS } }
    const parsed = JSON.parse(raw)
    const { keys, settings } = normalize(parsed)
    return { keys, settings }
  } catch {
    return { keys: [], settings: { ...DEFAULTS } }
  }
}

export function saveState(state: PersistedState): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state))
  } catch {
    // 存储不可用（隐私模式/配额）时静默失败，功能仍可用但不持久
  }
}

function normalize(raw: unknown): PersistedState {
  if (!raw || typeof raw !== 'object') return { keys: [], settings: { ...DEFAULTS } }
  const d = raw as Record<string, unknown>
  const keys = Array.isArray(d.keys)
    ? d.keys
        .filter((k): k is Record<string, unknown> => !!k && typeof k === 'object' && typeof k.key === 'string' && k.key.length > 0)
        .map((k) => ({
          id: typeof k.id === 'string' ? k.id : '',
          name: typeof k.name === 'string' ? k.name : '',
          key: k.key as string,
          last: k.last && typeof k.last === 'object' ? (k.last as PersistedState['keys'][number]['last']) : null,
        }))
    : []
  const s = (typeof d.settings === 'object' && d.settings !== null ? d.settings : {}) as Record<string, unknown>
  const v = Number(s.v) || 1
  const mode = ['auto', 'sameorigin', 'direct', 'custom'].includes(String(s.mode)) ? (s.mode as PersistedState['settings']['mode']) : 'auto'
  // v1 → v2 迁移：旧默认是“关闭自动刷新”，新默认是“每分钟”；仅迁移一次，之后显式选择仍被尊重
  const autoRefresh = v < 2 ? DEFAULTS.autoRefresh : [0, 30, 60, 300].includes(Number(s.autoRefresh)) ? Number(s.autoRefresh) : DEFAULTS.autoRefresh
  return {
    keys,
    settings: {
      v: SCHEMA_V,
      mode,
      proxyUrl: typeof s.proxyUrl === 'string' ? s.proxyUrl : '',
      autoRefresh,
      theme: ['auto', 'light', 'dark'].includes(String(s.theme)) ? (s.theme as PersistedState['settings']['theme']) : 'auto',
      sortKey: ['weekly', 'monthly', 'rolling', 'name'].includes(String(s.sortKey))
        ? (s.sortKey as PersistedState['settings']['sortKey'])
        : DEFAULTS.sortKey,
    },
  }
}
