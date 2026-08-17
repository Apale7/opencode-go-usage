<script setup lang="ts">
import { ref } from 'vue'

const emit = defineEmits<{ add: [text: string] }>()

const text = ref('')

function submit() {
  if (!text.value.trim()) return
  emit('add', text.value)
  text.value = ''
}
</script>

<template>
  <div class="panel">
    <h2>＋ 添加 API Key</h2>
    <div class="add-row">
      <textarea
        v-model="text"
        rows="2"
        placeholder="粘贴 Key，支持多行批量添加&#10;每行格式：sk-xxxx 或「昵称 sk-xxxx」或「sk-xxxx 昵称」"
        @keydown.ctrl.enter="submit"
      />
      <button class="btn primary" :disabled="!text.trim()" @click="submit">添加</button>
    </div>
    <div class="add-hint">
      批量添加示例：<code>sk-xxx123</code> <code>张三 sk-xxx123</code> <code>sk-xxx123 张三</code>
      · Key 只保存在你的浏览器里，可随时删除
    </div>
  </div>
</template>

<style scoped>
.panel {
  background: var(--card);
  border: 1px solid var(--card-border);
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 20px;
}
.panel h2 {
  font-size: 14px;
  color: var(--text-dim);
  font-weight: 600;
  margin-bottom: 12px;
  letter-spacing: 0.5px;
}
.add-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 10px;
}
@media (max-width: 640px) {
  .add-row {
    grid-template-columns: 1fr;
  }
}
.add-row textarea {
  background: var(--bg-soft);
  border: 1px solid var(--card-border);
  color: var(--text);
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 12px;
  font-family: var(--mono);
  line-height: 1.5;
  outline: none;
  transition: border-color 0.15s;
  resize: vertical;
  /* 高度至少容纳两行提示文案，避免默认出现滚动条 */
  min-height: 66px;
}
.add-row textarea:focus {
  border-color: var(--accent);
}
.add-hint {
  color: var(--text-dim);
  font-size: 12px;
  margin-top: 8px;
}
.add-hint code {
  background: var(--bg-soft);
  padding: 1px 6px;
  border-radius: 4px;
  font-family: var(--mono);
  font-size: 11px;
}
</style>
