import { readonly, ref } from 'vue'

/** 全局 1s 心跳，供倒计时等展示使用 */
const now = ref(Date.now())
setInterval(() => {
  now.value = Date.now()
}, 1000)

export function useTicker() {
  return { now: readonly(now) }
}
