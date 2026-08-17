// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

// _worker.js 无 TS 声明，动态导入
async function loadWorker(): Promise<{ fetch: (req: Request, env: { ASSETS: { fetch: (r: Request) => Promise<Response> } }) => Promise<Response> }> {
  const mod = (await import('../_worker.js')) as { default: unknown }
  return mod.default as never
}

const fakeAssets = {
  fetch: async (r: Request) => new Response('ASSETS:' + new URL(r.url).pathname),
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('_worker.js 同源代理桥', () => {
  it('/api/usage → opencode.ai/zen/go/v1/usage，透传 Authorization（URL 拼接回归测试）', async () => {
    const seen: { url?: string; auth?: string } = {}
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, opts: RequestInit) => {
        seen.url = url
        seen.auth = String((opts.headers as Headers)?.get?.('Authorization') ?? '')
        return new Response(JSON.stringify({ usage: { rolling: { status: 'ok', percent: 0 } } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }),
    )
    const worker = await loadWorker()
    const req = new Request('https://page.example.com/api/usage', {
      headers: { Authorization: 'Bearer sk-test' },
    })
    const resp = await worker.fetch(req, { ASSETS: fakeAssets })

    expect(seen.url).toBe('https://opencode.ai/zen/go/v1/usage') // 不能是 v1usage（少斜杠）
    expect(seen.auth).toBe('Bearer sk-test')
    expect(resp.status).toBe(200)
    expect(resp.headers.get('content-type')).toBe('application/json')
    expect(resp.headers.get('cache-control')).toBe('no-store')
    expect(resp.headers.get('access-control-allow-origin')).toBe('*')
  })

  it('带 query 时保留到上游', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } })),
    )
    const worker = await loadWorker()
    await worker.fetch(new Request('https://page.example.com/api/usage?foo=1'), { ASSETS: fakeAssets })
    expect(vi.mocked(fetch)).toHaveBeenCalledWith(
      'https://opencode.ai/zen/go/v1/usage?foo=1',
      expect.objectContaining({}),
    )
  })

  it('OPTIONS → 204 + CORS 头', async () => {
    const worker = await loadWorker()
    const resp = await worker.fetch(new Request('https://page.example.com/api/usage', { method: 'OPTIONS' }), {
      ASSETS: fakeAssets,
    })
    expect(resp.status).toBe(204)
    expect(resp.headers.get('access-control-allow-origin')).toBe('*')
  })

  it('非 /api/ 路径回退静态资源', async () => {
    const worker = await loadWorker()
    const resp = await worker.fetch(new Request('https://page.example.com/index.html'), { ASSETS: fakeAssets })
    expect(await resp.text()).toBe('ASSETS:/index.html')
  })

  it('上游错误状态与 body 原样透传', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ type: 'error', error: { type: 'AuthError', message: 'Unauthorized' } }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    )
    const worker = await loadWorker()
    const resp = await worker.fetch(new Request('https://page.example.com/api/usage', {
      headers: { Authorization: 'Bearer sk-bad' },
    }), { ASSETS: fakeAssets })
    expect(resp.status).toBe(401)
    expect(await resp.json()).toMatchObject({ type: 'error' })
  })
})
