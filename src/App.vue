<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import type { KeyItem, Settings, SortKey, Theme } from './types'
import { SORT_LABELS } from './types'
import { state, addKeys, removeKey, renameKey } from './store'
import { fetchUsage } from './api'
import { isKeyLimited } from './utils/parse'
import { sortKeys } from './utils/sort'
import { fmtTime } from './utils/format'
import StatsBar from './components/StatsBar.vue'
import KeyForm from './components/KeyForm.vue'
import KeyCard from './components/KeyCard.vue'
import SettingsModal from './components/SettingsModal.vue'

/* ---------------- 统计与排序 ---------------- */
const sortedKeys = computed(() => sortKeys(state.keys, state.settings.sortKey))
function setSortKey(e: Event) {
  state.settings.sortKey = (e.target as HTMLSelectElement).value as SortKey
}
const limitedCount = computed(() => state.keys.filter(isLimited).length)
const lastAt = computed(() => {
  let t: string | null = null
  for (const k of state.keys) if (k.last && (!t || k.last.at > t)) t = k.last.at
  return t ? fmtTime(t) : '—'
})

function isLimited(item: KeyItem): boolean {
  return item.last?.ok === true && isKeyLimited(item.last.data)
}

/* ---------------- 查询 ---------------- */
const queryingIds = reactive(new Set<string>())

async function queryOne(item: KeyItem) {
  queryingIds.add(item.id)
  item.last = null
  try {
    item.last = await fetchUsage(item.key, state.settings)
  } catch (e) {
    item.last = { ok: false, error: e instanceof Error ? e.message : String(e), at: new Date().toISOString() }
  } finally {
    queryingIds.delete(item.id)
  }
}

async function queryKeys(items: KeyItem[]) {
  for (const item of items) await queryOne(item)
}

async function queryAll() {
  await queryKeys(state.keys)
  lastRefreshAt = Date.now()
  const limited = state.keys.filter(isLimited)
  if (limited.length) toast(`查询完成：${limited.length} 个 Key 已受限(标红)`, true)
  else if (state.keys.length) toast('查询完成：全部正常 ✅')
}

/* ---------------- 自动刷新 ---------------- */
/** 秒数 → 可读间隔文案 */
function fmtInterval(sec: number): string {
  if (sec <= 0) return ''
  if (sec % 60 === 0) return `${sec / 60} 分钟`
  return `${sec} 秒`
}
let autoTimer: number | undefined
function setupAutoRefresh() {
  if (autoTimer !== undefined) clearInterval(autoTimer)
  autoTimer = undefined
  if (!state.settings.autoRefresh) return
  autoTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible' && state.keys.length) queryAll()
  }, state.settings.autoRefresh * 1000)
}
watch(() => state.settings.autoRefresh, setupAutoRefresh)

/** 切回前台时兜底刷新：仅当距上次刷新已超过「配置的自动刷新间隔」才立即刷新，避免与定时刷新叠加 */
let lastRefreshAt = 0
function onVisibilityChange() {
  if (document.visibilityState !== 'visible') return
  if (!state.settings.autoRefresh || !state.keys.length) return
  if (Date.now() - lastRefreshAt < state.settings.autoRefresh * 1000) return
  void queryAll()
}

onMounted(() => {
  setupAutoRefresh()
  document.addEventListener('visibilitychange', onVisibilityChange)
})
onUnmounted(() => {
  if (autoTimer !== undefined) clearInterval(autoTimer)
  document.removeEventListener('visibilitychange', onVisibilityChange)
})

/* ---------------- 主题 ---------------- */
const THEME_CYCLE: Theme[] = ['auto', 'light', 'dark']
const THEME_ICON: Record<Theme, string> = { auto: '🌓', light: '☀️', dark: '🌙' }
const THEME_LABEL: Record<Theme, string> = { auto: '跟随系统', light: '浅色', dark: '深色' }
const themeIcon = computed(() => THEME_ICON[state.settings.theme])
const themeTitle = computed(() => `主题：${THEME_LABEL[state.settings.theme]}（点击切换）`)

function applyTheme(theme: Theme) {
  if (theme === 'auto') document.documentElement.removeAttribute('data-theme')
  else document.documentElement.setAttribute('data-theme', theme)
}
function cycleTheme() {
  const i = THEME_CYCLE.indexOf(state.settings.theme)
  state.settings.theme = THEME_CYCLE[(i + 1) % THEME_CYCLE.length]
}
watch(() => state.settings.theme, applyTheme)
applyTheme(state.settings.theme) // 挂载前同步应用，避免主题闪烁

/* ---------------- Toast ---------------- */
const toastState = reactive({ msg: '', isErr: false, show: false })
let toastTimer: number | undefined
function toast(msg: string, isErr = false) {
  toastState.msg = msg
  toastState.isErr = isErr
  toastState.show = true
  if (toastTimer !== undefined) clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toastState.show = false
  }, 3200)
}

/* ---------------- 设置 ---------------- */
const settingsOpen = ref(false)
function onSettingsClose(settings: Omit<Settings, 'theme' | 'sortKey' | 'v'>) {
  state.settings.mode = settings.mode
  state.settings.proxyUrl = settings.proxyUrl
  state.settings.autoRefresh = settings.autoRefresh
  settingsOpen.value = false
  toast('设置已保存')
}

/* ---------------- 导出 / 导入 ---------------- */
function exportKeys() {
  const data = {
    exportedAt: new Date().toISOString(),
    keys: state.keys.map((k) => ({ name: k.name, key: k.key })),
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'opencode-go-keys.json'
  a.click()
  URL.revokeObjectURL(a.href)
}

const importInput = ref<HTMLInputElement | null>(null)
function onImportFile(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  const rd = new FileReader()
  rd.onload = () => {
    try {
      const d = JSON.parse(String(rd.result))
      const arr = Array.isArray(d) ? d : d.keys ?? []
      const lines = arr.map((k: { name?: string; key?: string }) => (k.name ? `${k.name} ${k.key}` : k.key)).join('\n')
      const { added, duplicated } = addKeys(lines, '')
      if (!added.length) {
        toast(duplicated ? '导入完成：全部为重复 Key' : '导入完成：没有可导入的内容', true)
        return
      }
      toast(`导入完成：新增 ${added.length} 个${duplicated ? `，跳过重复 ${duplicated} 个` : ''}，正在查询…`)
      void queryKeys(added) // 导入后立即查询
    } catch {
      toast('导入失败：文件不是有效的 JSON', true)
    }
  }
  rd.readAsText(file)
  ;(e.target as HTMLInputElement).value = ''
}

function onAdd(text: string) {
  const { added, duplicated } = addKeys(text)
  if (!added.length) {
    toast(duplicated ? '全部是重复 Key，未添加' : '没有可添加的内容', true)
    return
  }
  toast(`已添加 ${added.length} 个 Key${duplicated ? `，跳过重复 ${duplicated} 个` : ''}，正在查询…`)
  void queryKeys(added) // 录入后立即查询，不等用户点击
}
</script>

<template>
  <div class="wrap">
    <header>
      <div>
        <h1>OpenCode GO <span class="dot">·</span> 用量看板</h1>
        <p>纯前端页面 · Key 仅保存在当前浏览器 localStorage · 查询 opencode.ai 各窗口余量</p>
      </div>
      <div class="hdr-actions">
        <button class="btn" :title="themeTitle" @click="cycleTheme">{{ themeIcon }}</button>
        <button class="btn" @click="settingsOpen = true">⚙ 设置</button>
        <button class="btn" title="导出 Key 列表(JSON)" @click="exportKeys">⤓ 导出</button>
        <button class="btn" title="导入 Key 列表(JSON)" @click="importInput?.click()">⤒ 导入</button>
        <input ref="importInput" type="file" accept="application/json" style="display: none" @change="onImportFile" />
      </div>
    </header>

    <StatsBar :total="state.keys.length" :ok-count="state.keys.length - limitedCount" :limited="limitedCount" :last-at="lastAt" />

    <KeyForm @add="onAdd" />

    <div class="refresh-row">
      <button class="btn primary" :disabled="!state.keys.length || queryingIds.size > 0" @click="queryAll">
        <span v-if="queryingIds.size > 0" class="spin"></span>
        {{ queryingIds.size > 0 ? `刷新中 ${queryingIds.size}/${state.keys.length} …` : '🔄 刷新' }}
      </button>
      <span class="auto-hint">排序</span>
      <select class="sort-select" :value="state.settings.sortKey" title="排序规则（100% 最后 · 0% 中间 · 0-100% 升序最前）" @change="setSortKey">
        <option v-for="(label, k) in SORT_LABELS" :key="k" :value="k">{{ label }}</option>
      </select>
      <span v-if="state.settings.autoRefresh" class="auto-hint">自动刷新：每 {{ fmtInterval(state.settings.autoRefresh) }}</span>
    </div>

    <div v-if="state.keys.length" class="list">
      <KeyCard v-for="k in sortedKeys" :key="k.id" :item="k" :querying="queryingIds.has(k.id)" @remove="removeKey" @rename="renameKey" />
    </div>
    <div v-else class="empty">
      <div class="big">🗝️</div>
      还没有 Key。在上方粘贴你的 OpenCode GO API Key 开始查询余量。
    </div>

    <footer>
      <b>安全说明：</b>Key 仅保存在<b>当前浏览器</b>的 localStorage 中，不会上传到任何服务器；查询请求通过你选择的请求模式发出（默认自动：同源代理 → 直连 → 自定义代理）。该 API 未开启 CORS，因此推荐将本页面部署到
      <b>Cloudflare Pages</b>（仓库自带 <code>_worker.js</code> 同源代理桥，零配置）。请勿将本页面部署在不受你信任的域名下，以免页面被篡改窃取 Key。
    </footer>
  </div>

  <SettingsModal :open="settingsOpen" :settings="state.settings" @close="onSettingsClose" />

  <div class="toast" :class="{ show: toastState.show, err: toastState.isErr }">{{ toastState.msg }}</div>
</template>

<style scoped>
.wrap {
  max-width: 960px;
  margin: 0 auto;
}
header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}
header h1 {
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.5px;
}
header h1 .dot {
  color: var(--accent);
}
header p {
  color: var(--text-dim);
  font-size: 13px;
  margin-top: 4px;
}
.hdr-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.refresh-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.auto-hint {
  font-size: 12px;
  color: var(--text-dim);
}
.sort-select {
  background: var(--bg-soft);
  border: 1px solid var(--card-border);
  color: var(--text);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 12px;
  font-family: inherit;
  outline: none;
  cursor: pointer;
}
.sort-select:focus {
  border-color: var(--accent);
}
.empty {
  text-align: center;
  color: var(--text-dim);
  padding: 48px 16px;
  font-size: 14px;
}
.empty .big {
  font-size: 40px;
  margin-bottom: 10px;
}
footer {
  margin-top: 28px;
  color: var(--text-dim);
  font-size: 12px;
  line-height: 1.8;
}
footer b {
  color: var(--text);
}
footer code {
  background: var(--bg-soft);
  padding: 1px 6px;
  border-radius: 4px;
  font-family: var(--mono);
  font-size: 11px;
}
.spin {
  display: inline-block;
  width: 12px;
  height: 12px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: rot 0.7s linear infinite;
  vertical-align: -1px;
  margin-right: 6px;
}
@keyframes rot {
  to {
    transform: rotate(360deg);
  }
}
</style>
