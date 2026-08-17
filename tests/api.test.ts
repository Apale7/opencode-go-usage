import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_DIRECT, buildUrl, fetchUsage } from '../src/api'
import type { Settings } from '../src/types'

const GOOD_KEY = 'sk-good'
const BAD_KEY = 'sk-bad'
const SAMPLE = {
  usage: {
    rolling: { status: 'ok', percent: 12.5, resetsAt: new Date(Date.now() + 3e6).toISOString() },
    weekly: { status: 'ok', percent: 45, resetsAt: new Date(Date.now() + 2.6e8).toISOString() },
    monthly: { status: 'ok', percent: 99.9, resetsAt: new Date(Date.now() + 2.6e9).toISOString() },
  },
}

const settings = (mode: Settings['mode'], proxyUrl = ''): Settings => ({ v: 2, mode, proxyUrl, autoRefresh: 0, theme: 'auto', sortKey: 'weekly' })

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('buildUrl', () => {
  it('sameorigin / direct / custom 模板', () => {
    expect(buildUrl('sameorigin', '')).toBe('/api/usage')
    expect(buildUrl('direct', '')).toBe(API_DIRECT)
    expect(buildUrl('custom', 'https://proxy.example/?url={url}')).toBe(
      `https://proxy.example/?url=${encodeURIComponent(API_DIRECT)}`,
    )
    expect(buildUrl('custom', 'https://proxy.example/?q=')).toBe(
      `https://proxy.example/?q=${encodeURIComponent(API_DIRECT)}`,
    )
    expect(buildUrl('custom', '')).toBeNull()
    expect(buildUrl('auto', '')).toBeNull()
  })

  it('custom {path} 路径前缀模板', () => {
    expect(buildUrl('custom', 'https://example.com/opencode-api{path}')).toBe('https://example.com/opencode-api/usage')
  })
})

describe('fetchUsage', () => {
  it('custom 模式：转发 Authorization 并返回数据', async () => {
    let captured: { url?: string; auth?: string } = {}
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, opts: RequestInit) => {
        captured = { url, auth: String(opts.headers?.['Authorization'] ?? '') }
        return new Response(JSON.stringify(SAMPLE), { status: 200 })
      }),
    )
    const r = await fetchUsage(GOOD_KEY, settings('custom', 'https://proxy.example/?url={url}'))
    expect(r.ok).toBe(true)
    expect(captured.url).toContain(encodeURIComponent(API_DIRECT))
    expect(captured.auth).toBe(`Bearer ${GOOD_KEY}`)
  })

  it('custom {path} 模式：请求前缀 + /usage，透传 Authorization', async () => {
    let seen = ''
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, opts: RequestInit) => {
        seen = String(url)
        return new Response(JSON.stringify(SAMPLE), { status: 200 })
      }),
    )
    const r = await fetchUsage(GOOD_KEY, settings('custom', 'https://example.com/opencode-api{path}'))
    expect(seen).toBe('https://example.com/opencode-api/usage')
    expect(r.ok).toBe(true)
  })

  it('401 → 返回无效 key 错误', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ type: 'error', error: { message: 'Unauthorized' } }), { status: 401 })),
    )
    const r = await fetchUsage(BAD_KEY, settings('custom', 'https://proxy.example/'))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain('401')
  })

  it('auto 模式：同源代理失败后回退到直连', async () => {
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        calls.push(url)
        if (url.startsWith('/api/')) {
          throw new TypeError('Failed to fetch')
        }
        return new Response(JSON.stringify(SAMPLE), { status: 200 })
      }),
    )
    const r = await fetchUsage(GOOD_KEY, settings('auto'))
    expect(r.ok).toBe(true)
    expect(calls).toEqual(['/api/usage', API_DIRECT])
    if (r.ok) expect(r.data.weekly.percent).toBe(45)
  })

  it('auto 模式：全部失败时汇总各环节错误', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      }),
    )
    const r = await fetchUsage(GOOD_KEY, settings('auto'))
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.error).toContain('所有请求方式均失败')
      expect(r.error).toContain('同源代理')
      expect(r.error).toContain('直连')
    }
  })

  it('auto 模式：同源代理成功时不再请求直连', async () => {
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        calls.push(url)
        return new Response(JSON.stringify(SAMPLE), { status: 200 })
      }),
    )
    const r = await fetchUsage(GOOD_KEY, settings('auto'))
    expect(r.ok).toBe(true)
    expect(calls).toEqual(['/api/usage'])
  })

  it('custom 模式未填模板 → 明确报错', async () => {
    const r = await fetchUsage(GOOD_KEY, settings('custom', ''))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain('代理')
  })

  it('请求超时 → 超时错误', async () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, opts: RequestInit) => {
        return new Promise((_resolve, reject) => {
          opts.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
        })
      }),
    )
    const p = fetchUsage(GOOD_KEY, settings('custom', 'https://proxy.example/'))
    await vi.advanceTimersByTimeAsync(20000)
    const r = await p
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain('超时')
  })
})
