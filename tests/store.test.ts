import { beforeEach, describe, expect, it } from 'vitest'

// 在 import store 前预置 localStorage（store 模块导入时即读取）
localStorage.setItem(
  'oug.v1',
  JSON.stringify({
    keys: [{ id: 'k1', name: '张三', key: 'sk-aaa', last: null }],
    settings: { mode: 'auto', proxyUrl: '', autoRefresh: 0, theme: 'dark' },
  }),
)

const { state, addKeys, removeKey, renameKey } = await import('../src/store')
const { loadState } = await import('../src/storage')

function reset() {
  state.keys = [{ id: 'k1', name: '张三', key: 'sk-aaa', last: null }]
  state.settings = { v: 2, mode: 'auto', proxyUrl: '', autoRefresh: 0, theme: 'auto', sortKey: 'weekly' }
}

describe('store', () => {
  it('从 localStorage 加载初始状态（含主题）', () => {
    expect(state.keys).toHaveLength(1)
    expect(state.keys[0].name).toBe('张三')
    expect(state.settings.mode).toBe('auto')
    expect(state.settings.theme).toBe('dark')
  })

  it('loadState：未设置主题时默认 auto，未设置自动刷新时默认 60s', () => {
    localStorage.setItem('oug.v1', JSON.stringify({ keys: [], settings: { mode: 'auto', proxyUrl: '' } }))
    const s = loadState()
    expect(s.settings.theme).toBe('auto')
    expect(s.settings.autoRefresh).toBe(300)
    expect(s.settings.v).toBe(4)
  })

  it('loadState：v1 旧设置（autoRefresh=0 旧默认）迁移为 300s', () => {
    localStorage.setItem('oug.v1', JSON.stringify({ keys: [], settings: { mode: 'auto', proxyUrl: '', autoRefresh: 0 } }))
    const s = loadState()
    expect(s.settings.v).toBe(4)
    expect(s.settings.autoRefresh).toBe(300) // 迁移生效
  })

  it('loadState：v3 旧默认 60s 迁移为 300s', () => {
    localStorage.setItem(
      'oug.v1',
      JSON.stringify({ keys: [], settings: { v: 3, mode: 'auto', proxyUrl: '', autoRefresh: 60, theme: 'auto', sortKey: 'weekly' } }),
    )
    const s = loadState()
    expect(s.settings.v).toBe(4)
    expect(s.settings.autoRefresh).toBe(300)
  })

  it('loadState：显式设置的间隔（非旧默认 60）被保留', () => {
    for (const keep of [0, 30, 120, 300, 3600]) {
      localStorage.setItem(
        'oug.v1',
        JSON.stringify({ keys: [], settings: { v: 3, mode: 'auto', proxyUrl: '', autoRefresh: keep, theme: 'auto', sortKey: 'weekly' } }),
      )
      expect(loadState().settings.autoRefresh).toBe(keep)
    }
  })

  it('loadState：非法间隔回退默认 300s', () => {
    for (const bad of [5, 99999, -1, 60.5]) {
      localStorage.setItem(
        'oug.v1',
        JSON.stringify({ keys: [], settings: { v: 4, mode: 'auto', proxyUrl: '', autoRefresh: bad, theme: 'auto', sortKey: 'weekly' } }),
      )
      expect(loadState().settings.autoRefresh).toBe(300)
    }
  })

  it('loadState：v2 设置尊重显式关闭自动刷新', () => {
    localStorage.setItem(
      'oug.v1',
      JSON.stringify({ keys: [], settings: { v: 2, mode: 'auto', proxyUrl: '', autoRefresh: 0, theme: 'auto', sortKey: 'weekly' } }),
    )
    const s = loadState()
    expect(s.settings.autoRefresh).toBe(0)
  })

  it('loadState：v3 迁移（GH Pages 构建注入默认代理，覆盖旧设置）', () => {
    vi.stubEnv('VITE_DEFAULT_PROXY', 'https://cchub.example.com/opencode-api{path}')
    localStorage.setItem(
      'oug.v1',
      JSON.stringify({ keys: [], settings: { v: 2, mode: 'sameorigin', proxyUrl: '', autoRefresh: 0, theme: 'auto', sortKey: 'weekly' } }),
    )
    const s = loadState()
    expect(s.settings.v).toBe(4)
    expect(s.settings.proxyUrl).toBe('https://cchub.example.com/opencode-api{path}')
    expect(s.settings.mode).toBe('auto')
    vi.unstubAllEnvs()
  })

  it('loadState：自部署构建（无环境变量）保留用户代理设置', () => {
    localStorage.setItem(
      'oug.v1',
      JSON.stringify({ keys: [], settings: { v: 2, mode: 'custom', proxyUrl: 'https://user.example.com/?url={url}', autoRefresh: 0, theme: 'auto', sortKey: 'weekly' } }),
    )
    const s = loadState()
    expect(s.settings.v).toBe(4)
    expect(s.settings.proxyUrl).toBe('https://user.example.com/?url={url}')
    expect(s.settings.mode).toBe('custom')
  })

  it('loadState：全新访客在 GH Pages 构建下拿到默认代理', () => {
    vi.stubEnv('VITE_DEFAULT_PROXY', 'https://cchub.example.com/opencode-api{path}')
    localStorage.removeItem('oug.v1')
    const s = loadState()
    expect(s.settings.proxyUrl).toBe('https://cchub.example.com/opencode-api{path}')
    expect(s.settings.mode).toBe('auto')
    vi.unstubAllEnvs()
  })

  it('loadState：非法值回退默认', () => {
    localStorage.setItem('oug.v1', JSON.stringify({ keys: 'x', settings: { v: 2, mode: 'weird', theme: 'blue' } }))
    const s = loadState()
    expect(s.keys).toEqual([])
    expect(s.settings.mode).toBe('auto')
    expect(s.settings.theme).toBe('auto')
    expect(s.settings.autoRefresh).toBe(300)
  })

  it('addKeys：批量添加并去重，返回新增项', () => {
    reset()
    const r = addKeys('sk-bbb 李四\nsk-ccc\nsk-aaa 重复')
    expect(r.duplicated).toBe(1)
    expect(r.added.map((k) => k.key)).toEqual(['sk-bbb', 'sk-ccc'])
    expect(state.keys).toHaveLength(3)
    expect(state.keys.find((k) => k.key === 'sk-bbb')?.name).toBe('李四')
  })

  it('removeKey / renameKey', () => {
    reset()
    removeKey('k1')
    expect(state.keys).toHaveLength(0)
    state.keys.push({ id: 'k2', name: '', key: 'sk-zzz', last: null })
    renameKey('k2', '王五')
    expect(state.keys[0].name).toBe('王五')
  })
})
