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
</script>

<template>
  <div class="win" :class="{ limited }" v-if="win">
    <div class="win-top">
      <span class="win-name">{{ label }}</span>
      <span class="win-meta"
        >已用 <b>{{ pctText(pct) }}%</b> · 剩余 {{ pctText(remain) }}%</span
      >
    </div>
    <div class="bar" :class="barClass"><i :style="{ width: Math.min(100, pct) + '%' }"></i></div>
    <div class="win-status">
      <span class="badge" :class="limited ? 'limited' : 'ok'">
        {{ limited ? '⚠ 已受限' : '正常' }}
      </span>
      <span v-if="win.resetsAt" class="countdown">{{ fmtTime(win.resetsAt) }} {{ countdownText(win.resetsAt, now) }}</span>
    </div>
  </div>
</template>

<style scoped>
.win {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.win-top {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}
.win-name {
  font-size: 13px;
  color: var(--text-dim);
  font-weight: 600;
}
.win-meta {
  font-size: 12px;
  color: var(--text-dim);
  font-variant-numeric: tabular-nums;
}
.win-meta b {
  color: var(--text);
}
.win.limited .win-meta b {
  color: var(--red);
}
.bar {
  height: 8px;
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
.win-status {
  font-size: 11px;
  color: var(--text-dim);
  display: flex;
  align-items: center;
  gap: 8px;
}
.win.limited .countdown {
  color: var(--red);
}
</style>
