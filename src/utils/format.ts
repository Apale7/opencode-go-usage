/** ISO 时间 → 本地 "MM-DD HH:mm" */
export function fmtTime(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/** 相对倒计时文本，如 "2 小时 15 分后重置" */
export function countdownText(iso?: string | null, now = Date.now()): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const diff = d.getTime() - now
  if (diff <= 0) return '· 即将重置'
  const s = Math.floor(diff / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (h > 0) return `· ${h} 小时 ${m} 分后重置`
  if (m > 0) return `· ${m} 分后重置`
  return `· ${s} 秒后重置`
}

/** 百分比展示：整数不带小数点，小数保留 1 位 */
export function pctText(p: number): string {
  const n = Math.round(p * 10) / 10
  return String(n % 1 === 0 ? n : n.toFixed(1))
}

/** Key 打码展示 */
export function maskKey(k: string): string {
  if (!k) return ''
  if (k.length <= 10) return k.slice(0, 3) + '••••'
  return k.slice(0, 7) + '••••' + k.slice(-4)
}

export function uid(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`
}
