<script setup lang="ts">
import { computed } from 'vue'
import type { UsageWindow } from '../types'
import { isWindowLimited } from '../utils/parse'
import { countdownText, fmtTime, pctText } from '../utils/format'

const props = defineProps<{
  label: string
  win?: UsageWindow | null
  now: number
}>()

const pct = computed(() => (typeof props.win?.percent === 'number' ? props.win.percent : 0))
const limited = computed(() => isWindowLimited(props.win))
const remain = computed(() => Math.max(0, 100 - pct.value))
const barClass = computed(() => (pct.value >= 100 ? 'danger' : pct.value >= 70 ? 'warn' : ''))
const title = computed(() => {
  const parts = [`${props.label} · 已用 ${pctText(pct.value)}% · 剩余 ${pctText(remain.value)}%`]
  if (props.win?.resetsAt) parts.push(`重置 ${fmtTime(props.win.resetsAt)}`)
  if (props.win?.status) parts.push(`状态 ${props.win.status}`)
  return parts.join('\n')
})
</script>

<template>
  <div v-if="win" class="cell" :class="{ limited }" :title="title">
    <div class="cell-top">
      <span class="cell-label">{{ label }}</span>
      <span class="cell-pct">{{ pctText(pct) }}%</span>
    </div>
    <div class="bar" :class="barClass"><i :style="{ width: Math.min(100, pct) + '%' }"></i></div>
    <div v-if="win.resetsAt" class="cell-reset">{{ fmtTime(win.resetsAt) }} {{ countdownText(win.resetsAt, now) }}</div>
  </div>
</template>

<style scoped>
.cell {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.cell-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.cell-label {
  font-size: 11px;
  color: var(--text-dim);
  font-weight: 600;
  letter-spacing: 0.2px;
  white-space: nowrap;
}
.cell-pct {
  font-size: 13px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--text);
  white-space: nowrap;
}
.cell.limited .cell-pct {
  color: var(--red);
}
.bar {
  height: 5px;
  border-radius: 999px;
  background: var(--bg-soft);
  overflow: hidden;
  border: 1px solid var(--card-border);
}
.bar > i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--green);
  transition: width 0.6s ease, background 0.3s;
}
.bar.warn > i {
  background: var(--orange);
}
.bar.danger > i {
  background: var(--red);
}
.cell-reset {
  font-size: 10px;
  color: var(--text-dim);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cell.limited .cell-reset {
  color: var(--red);
}
</style>
