/** 单个用量窗口（rolling / weekly / monthly …） */
export interface UsageWindow {
  status?: string
  percent?: number
  resetsAt?: string
}

/** opencode.ai/zen/go/v1/usage 成功响应 */
export interface UsageResponse {
  usage: Record<string, UsageWindow>
}

/** 单次查询结果 */
export type QueryResult =
  | { ok: true; data: Record<string, UsageWindow>; via?: string; at: string }
  | { ok: false; error: string; via?: string; at: string }

export interface KeyItem {
  id: string
  name: string
  key: string
  last?: QueryResult | null
}

export type RequestMode = 'auto' | 'sameorigin' | 'direct' | 'custom'

export type Theme = 'auto' | 'light' | 'dark'

/** 排序依据：按某个用量窗口（100%最后 / 0%中间 / 0-100%升序最前）或昵称 */
export type SortKey = 'weekly' | 'monthly' | 'rolling' | 'name'

export interface Settings {
  /** 持久化 schema 版本，用于迁移旧默认值（当前 2） */
  v: number
  mode: RequestMode
  proxyUrl: string
  /** 自动刷新间隔秒数，0 表示关闭，默认 60（每分钟） */
  autoRefresh: number
  /** 主题：auto = 跟随系统 */
  theme: Theme
  /** 排序规则，默认按 weekly */
  sortKey: SortKey
}

export interface PersistedState {
  keys: KeyItem[]
  settings: Settings
}

/** 已知窗口的展示顺序与标签；未知窗口追加在后面 */
export const WINDOW_META: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'rolling', label: '5h 滚动' },
  { id: 'weekly', label: 'weekly' },
  { id: 'monthly', label: 'monthly' },
]

export const SORT_LABELS: Record<SortKey, string> = {
  weekly: '按 weekly 排序',
  monthly: '按 monthly 排序',
  rolling: '按 5h 滚动 排序',
  name: '按昵称排序',
}
