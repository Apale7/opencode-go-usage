import { reactive, watch } from 'vue'
import type { KeyItem, PersistedState } from './types'
import { loadState, saveState } from './storage'
import { parseKeyLines } from './utils/parse'
import { uid } from './utils/format'

export const state = reactive<PersistedState>(loadState())

watch(
  state,
  (s) => saveState(s),
  { deep: true },
)

/** 批量添加；返回新增 Key 的响应式引用（供立即查询）与重复数量 */
export function addKeys(text: string, defaultName = ''): { added: KeyItem[]; duplicated: number } {
  const parsed = parseKeyLines(text, defaultName)
  const added: KeyItem[] = []
  let duplicated = 0
  for (const { key, name } of parsed) {
    if (state.keys.some((k) => k.key === key)) {
      duplicated++
      continue
    }
    // 必须从 state.keys 取回代理引用：直接持有原始对象会绕过 Vue 响应式
    state.keys.push({ id: uid(), name, key, last: null })
    added.push(state.keys[state.keys.length - 1]!)
  }
  return { added, duplicated }
}

export function removeKey(id: string): void {
  state.keys = state.keys.filter((k) => k.id !== id)
}

export function renameKey(id: string, name: string): void {
  const k = state.keys.find((k) => k.id === id)
  if (k) k.name = name
}

export function findKey(id: string): KeyItem | undefined {
  return state.keys.find((k) => k.id === id)
}
