import type { PersistedState } from './types'

const LS_KEY = 'oug.v1'

/**
 * v1：默认关闭自动刷新；v2：默认每分钟；v3：GH Pages 构建默认注入站主代理；v4：默认 5 分钟
 * 注意：自部署构建（无 VITE_DEFAULT_PROXY）不包含任何代理信息
 */
const SCHEMA_V = 4
const DEFAULTS = { v: SCHEMA_V, mode: 'auto', proxyUrl: '', autoRefresh: 300, theme: 'auto', sortKey: 'weekly' } as const

/** GitHub Pages 演示站构建时通过 VITE_DEFAULT_PROXY 注入默认代理模板；自部署为空 */
function envDefaultProxy(): string {
  return import.meta.env.VITE_DEFAULT_PROXY || ''
}

export function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return { keys: [], settings: { ...DEFAULTS, proxyUrl: envDefaultProxy() } }
    const parsed = JSON.parse(raw)
    const { keys, settings } = normalize(parsed)
    return { keys, settings }
  } catch {
    return { keys: [], settings: { ...DEFAULTS, proxyUrl: envDefaultProxy() } }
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
  // 刷新间隔：0=关闭，或 10~86400 的整数秒；其余非法值回退默认
  const rawN = Number(s.autoRefresh)
  const validInterval = rawN === 0 || (Number.isInteger(rawN) && rawN >= 10 && rawN <= 86400)
  let autoRefresh = v < 2 ? DEFAULTS.autoRefresh : validInterval ? rawN : DEFAULTS.autoRefresh
  // v3 → v4 迁移：旧默认 60 秒 → 新默认 300 秒（仅当从未改过默认值时）
  if (v < 4 && autoRefresh === 60) autoRefresh = DEFAULTS.autoRefresh
  // v2 → v3 迁移：GitHub Pages 演示构建注入默认代理；自部署构建无环境变量时保留用户原值
  const defaultProxy = envDefaultProxy()
  const proxyUrl = v < 3 && defaultProxy ? defaultProxy : typeof s.proxyUrl === 'string' ? s.proxyUrl : ''
  const finalMode = v < 3 && defaultProxy ? 'auto' : mode
  return {
    keys,
    settings: {
      v: SCHEMA_V,
      mode: finalMode,
      proxyUrl,
      autoRefresh,
      theme: ['auto', 'light', 'dark'].includes(String(s.theme)) ? (s.theme as PersistedState['settings']['theme']) : 'auto',
      sortKey: ['weekly', 'monthly', 'rolling', 'name'].includes(String(s.sortKey))
        ? (s.sortKey as PersistedState['settings']['sortKey'])
        : DEFAULTS.sortKey,
    },
  }
}
