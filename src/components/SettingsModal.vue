<script setup lang="ts">
import { reactive, watch } from 'vue'
import type { RequestMode, Settings } from '../types'

const props = defineProps<{
  open: boolean
  settings: Settings
}>()

const emit = defineEmits<{ close: [settings: Omit<Settings, 'theme' | 'sortKey' | 'v'>] }>()

const form = reactive({ mode: props.settings.mode as RequestMode, proxyUrl: props.settings.proxyUrl, autoRefresh: props.settings.autoRefresh })

watch(
  () => props.open,
  (open) => {
    if (open) {
      form.mode = props.settings.mode
      form.proxyUrl = props.settings.proxyUrl
      form.autoRefresh = props.settings.autoRefresh
    }
  },
)

function close() {
  emit('close', { mode: form.mode, proxyUrl: form.proxyUrl.trim(), autoRefresh: Number(form.autoRefresh) || 0 })
}
</script>

<template>
  <div v-if="open" class="modal-mask" @click.self="close">
    <div class="modal">
      <h3>⚙ 设置</h3>
      <div class="note">
        本 API(opencode.ai/zen/go/v1/usage)未开启浏览器 CORS，纯直连会被浏览器拦截。<br />
        <b>自动模式</b>会依次尝试：同源代理 → 直连 → 自定义代理，取第一个成功者。
      </div>

      <div class="field">
        <label>请求模式</label>
        <div class="radio-row">
          <label><input v-model="form.mode" type="radio" value="auto" /> 自动</label>
          <label><input v-model="form.mode" type="radio" value="sameorigin" /> 同源代理</label>
          <label><input v-model="form.mode" type="radio" value="direct" /> 直连</label>
          <label><input v-model="form.mode" type="radio" value="custom" /> 自定义代理</label>
        </div>
      </div>

      <div class="field">
                <label>自定义代理模板（支持 <code>{url}</code> 完整URL编码 或 <code>{path}</code> 路径前缀，不带占位符则自动拼接编码 URL）</label>
        <input v-model="form.proxyUrl" class="proxy-url" placeholder="https://corsproxy.io/?url={url}" spellcheck="false" />
      </div>

      <div class="field">
        <label>自动刷新（仅页面可见时）</label>
        <select v-model="form.autoRefresh">
          <option :value="0">关闭</option>
          <option :value="30">每 30 秒</option>
          <option :value="60">每 1 分钟（默认）</option>
          <option :value="300">每 5 分钟</option>
        </select>
      </div>

      <div class="modal-actions">
        <button class="btn" @click="close">保存</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
  padding: 16px;
}
.modal {
  background: var(--card);
  border: 1px solid var(--card-border);
  border-radius: 14px;
  padding: 20px;
  width: 100%;
  max-width: 460px;
  max-height: 90vh;
  overflow: auto;
}
.modal h3 {
  font-size: 16px;
  margin-bottom: 16px;
}
.note {
  font-size: 12px;
  color: var(--text-dim);
  line-height: 1.7;
  background: var(--bg-soft);
  border: 1px solid var(--card-border);
  border-radius: 8px;
  padding: 10px 12px;
  margin-bottom: 14px;
}
.field {
  margin-bottom: 14px;
}
.field > label {
  display: block;
  font-size: 12px;
  color: var(--text-dim);
  margin-bottom: 6px;
}
.field select,
.field input {
  width: 100%;
}
.radio-row {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.radio-row label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  cursor: pointer;
  background: var(--bg-soft);
  border: 1px solid var(--card-border);
  padding: 8px 12px;
  border-radius: 8px;
}
.radio-row label:has(input:checked) {
  border-color: var(--accent);
  color: var(--accent);
}
.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 16px;
}
</style>
