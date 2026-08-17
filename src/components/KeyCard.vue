<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import type { KeyItem } from '../types'
import { WINDOW_META } from '../types'
import { isKeyLimited } from '../utils/parse'
import { fmtTime, maskKey } from '../utils/format'
import { useTicker } from '../composables/useTicker'
import WindowCell from './WindowCell.vue'

const props = defineProps<{
  item: KeyItem
  querying?: boolean
}>()

const emit = defineEmits<{
  remove: [id: string]
  rename: [id: string, name: string]
}>()

const { now } = useTicker()

const revealed = ref(false)
const editing = ref(false)
const editValue = ref('')
const editInput = ref<HTMLInputElement | null>(null)

const limited = computed(() => props.item.last?.ok === true && isKeyLimited(props.item.last.data))
const hasResult = computed(() => !!props.item.last)

/** 按 WINDOW_META 顺序排列窗口，未知窗口追加在后面 */
const windows = computed(() => {
  const data = props.item.last?.ok ? props.item.last.data : undefined
  if (!data) return []
  const known = WINDOW_META.filter((w) => w.id in data)
  const extras = Object.keys(data).filter((id) => !WINDOW_META.some((w) => w.id === id))
  return [...known.map((w) => ({ id: w.id, label: w.label })), ...extras.map((id) => ({ id, label: id }))]
})

async function startEdit() {
  editing.value = true
  editValue.value = props.item.name || ''
  await nextTick()
  editInput.value?.focus()
  editInput.value?.select()
}

function commitEdit() {
  if (!editing.value) return
  editing.value = false
  emit('rename', props.item.id, editValue.value.trim())
}

function onReveal() {
  revealed.value = !revealed.value
}

async function onCopy() {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(props.item.key)
    } else {
      const ta = document.createElement('textarea')
      ta.value = props.item.key
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
  } finally {
    /* 复制失败静默 */
  }
}
</script>

<template>
  <div class="card" :class="{ limited }">
    <!-- 左列：昵称 + 脱敏 key 纵向排布（固定列宽，保证跨卡片对齐） -->
    <div class="left">
      <div class="name-line">
        <span class="name" :title="item.name || ''">
          <template v-if="editing">
            <input
              ref="editInput"
              v-model="editValue"
              maxlength="30"
              @blur="commitEdit"
              @keydown.enter="commitEdit"
              @keydown.esc="editing = false; editValue = item.name"
            />
          </template>
          <template v-else>
            <span class="name-text">{{ item.name || '(未命名)' }}</span>
            <button class="edit icon-btn" title="编辑昵称" @click="startEdit">✎</button>
          </template>
        </span>
        <span class="badges">
          <span v-if="querying" class="badge pending"><span class="spin"></span>查询中</span>
          <span v-if="hasResult" class="badge" :class="item.last?.ok ? (limited ? 'limited' : 'ok') : 'limited'">
            {{ !item.last?.ok ? '查询失败' : limited ? '已受限' : '正常' }}
          </span>
        </span>
      </div>
      <div class="keyline">
        <span class="key-text">{{ revealed ? item.key : maskKey(item.key) }}</span>
        <button class="icon-btn" :title="revealed ? '隐藏' : '显示'" @click="onReveal">👁</button>
        <button class="icon-btn" title="复制 Key" @click="onCopy">⧉</button>
        <button class="icon-btn" title="删除" @click="emit('remove', item.id)">🗑</button>
      </div>
    </div>

    <!-- 右列：三个窗口压缩在一行 -->
    <div class="right">
      <div v-if="!hasResult" class="card-msg">尚未查询 · 稍后自动刷新</div>
      <div v-else-if="!item.last!.ok" class="card-err">
        {{ item.last!.error }} <span class="dim">({{ fmtTime(item.last!.at) }})</span>
      </div>
      <div v-else class="windows">
        <WindowCell v-for="w in windows" :key="w.id" :label="w.label" :win="item.last!.data[w.id]" :now="now" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.card {
  position: relative;
  display: grid;
  /* 左列固定宽度 ≈ 脱敏key(15字符等宽)+操作按钮：紧凑且所有卡片按钮同列对齐 */
  grid-template-columns: minmax(0, 210px) minmax(0, 1fr);
  gap: 4px 20px;
  align-items: start;
  background: var(--card);
  border: 1px solid var(--card-border);
  border-radius: 12px;
  padding: 12px 16px;
  margin-bottom: 10px;
  transition: border-color 0.2s, box-shadow 0.2s;
}
.card.limited {
  border-color: rgba(231, 76, 60, 0.65);
  box-shadow: 0 0 0 1px rgba(231, 76, 60, 0.35), 0 4px 24px rgba(231, 76, 60, 0.12);
}
@media (max-width: 720px) {
  .card {
    grid-template-columns: 1fr;
    gap: 10px;
  }
}

/* 左列：昵称在上，脱敏 key 在下 */
.left {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.name-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.name {
  font-size: 15px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.name-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.name .edit {
  flex-shrink: 0;
}
/* 徽标右对齐到固定列宽的右缘，昵称长短不影响对齐 */
.badges {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.name input {
  background: var(--bg-soft);
  border: 1px solid var(--accent);
  color: var(--text);
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 14px;
  font-weight: 600;
  font-family: inherit;
  outline: none;
  width: 160px;
}
.edit {
  font-size: 12px;
  color: var(--text-dim);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.15s;
}
.card:hover .edit {
  opacity: 1;
}
.keyline {
  font-family: var(--mono);
  font-size: 12px;
  color: var(--text-dim);
  /* 文本弹性收缩，三个操作按钮固定右缘 → 所有卡片按钮同列对齐 */
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto auto;
  align-items: center;
  gap: 6px;
}
.key-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 右列：窗口一行 */
.right {
  min-width: 0;
}
.windows {
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
}
.windows > :deep(*) {
  flex: 1 1 140px;
}

.badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  font-weight: 600;
  letter-spacing: 0.3px;
}
.badge.limited {
  background: var(--red-bg);
  color: var(--red);
  border: 1px solid rgba(231, 76, 60, 0.4);
}
.badge.ok {
  background: var(--ok-bg);
  color: var(--green);
  border: 1px solid rgba(46, 204, 113, 0.35);
}
.badge.pending {
  background: var(--bg-soft);
  color: var(--text-dim);
  border: 1px solid var(--card-border);
}
.card-err {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--red-bg);
  color: var(--red);
  font-size: 12px;
  border: 1px solid rgba(214, 69, 53, 0.4);
  word-break: break-all;
}
.card-msg {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--bg-soft);
  color: var(--text-dim);
  font-size: 12px;
  border: 1px solid var(--card-border);
}
.dim {
  opacity: 0.6;
}
.spin {
  display: inline-block;
  width: 10px;
  height: 10px;
  border: 2px solid rgba(139, 147, 163, 0.35);
  border-top-color: var(--text-dim);
  border-radius: 50%;
  animation: rot 0.7s linear infinite;
  vertical-align: -1px;
  margin-right: 5px;
}
</style>
