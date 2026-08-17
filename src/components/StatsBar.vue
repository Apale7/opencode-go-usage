<script setup lang="ts">
defineProps<{
  total: number
  okCount: number
  limited: number
  lastAt: string
}>()
</script>

<template>
  <div class="stats">
    <div class="stat">
      <div class="num blue">{{ total }}</div>
      <div class="lbl">API Key 总数</div>
    </div>
    <div class="stat">
      <div class="num green">{{ okCount }}</div>
      <div class="lbl">正常</div>
    </div>
    <div class="stat">
      <div class="num red">{{ limited }}</div>
      <div class="lbl">已受限(红色标记)</div>
    </div>
    <div class="stat">
      <div class="num">{{ lastAt }}</div>
      <div class="lbl">上次刷新时间</div>
    </div>
  </div>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
  margin-bottom: 20px;
}
.stat {
  background: var(--card);
  border: 1px solid var(--card-border);
  border-radius: 12px;
  padding: 14px 16px;
}
.num {
  font-size: 26px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.num.blue { color: var(--accent); }
.num.green { color: var(--green); }
.num.red { color: var(--red); }
.lbl {
  color: var(--text-dim);
  font-size: 12px;
  margin-top: 2px;
}
</style>
