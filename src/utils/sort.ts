import type { KeyItem, SortKey, UsageWindow } from '../types'

/**
 * 窗口分组（排序规则）：
 *   0  → 0 < percent < 100：按 percent 升序排在最前
 *   1  → percent === 0：排在中间
 *   2  → percent >= 100：排在最后
 *   3  → 无该窗口数据 / 查询失败：垫底
 */
function windowGroup(win?: UsageWindow | null): number {
  const pct = win && typeof win.percent === 'number' ? win.percent : null
  if (pct === null) return 3
  if (pct >= 100) return 2
  if (pct === 0) return 1
  return 0
}

function windowOf(item: KeyItem, sortKey: Exclude<SortKey, 'name'>): UsageWindow | undefined {
  return item.last?.ok ? item.last.data[sortKey] : undefined
}

export function sortKeys(items: KeyItem[], sortKey: SortKey): KeyItem[] {
  return [...items].sort((a, b) => {
    if (sortKey === 'name') {
      return (a.name || '').localeCompare(b.name || '', 'zh')
    }
    const wa = windowOf(a, sortKey)
    const wb = windowOf(b, sortKey)
    const ga = windowGroup(wa)
    const gb = windowGroup(wb)
    if (ga !== gb) return ga - gb
    if (ga === 0) {
      const pa = wa!.percent!
      const pb = wb!.percent!
      if (pa !== pb) return pa - pb
    }
    // 次级排序：昵称，保证稳定
    return (a.name || '').localeCompare(b.name || '', 'zh')
  })
}
