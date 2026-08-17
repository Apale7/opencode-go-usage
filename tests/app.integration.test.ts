import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

const GOOD = 'sk-good' // 张三
const BAD = 'sk-bad' // 李四
const WANG = 'sk-wang' // 王五: rolling 100 → 受限
const ZHAO = 'sk-zhao' // 赵六: 全 0
const SUN = 'sk-sun' // 孙七: weekly 100 → 受限

const SAMPLE = {
  usage: {
    rolling: { status: 'ok', percent: 12.5, resetsAt: new Date(Date.now() + 3.2e6).toISOString() },
    weekly: { status: 'ok', percent: 45, resetsAt: new Date(Date.now() + 2.6e8).toISOString() },
    monthly: { status: 'ok', percent: 99.9, resetsAt: new Date(Date.now() + 2.6e9).toISOString() },
  },
}
const WANG_USAGE = {
  usage: {
    rolling: { status: 'ok', percent: 100, resetsAt: new Date(Date.now() + 3.2e6).toISOString() },
    weekly: { status: 'ok', percent: 80, resetsAt: new Date(Date.now() + 2.6e8).toISOString() },
    monthly: { status: 'ok', percent: 50, resetsAt: new Date(Date.now() + 2.6e9).toISOString() },
  },
}
const ZERO_USAGE = {
  usage: {
    rolling: { status: 'ok', percent: 0, resetsAt: new Date(Date.now() + 3.2e6).toISOString() },
    weekly: { status: 'ok', percent: 0, resetsAt: new Date(Date.now() + 2.6e8).toISOString() },
    monthly: { status: 'ok', percent: 0, resetsAt: new Date(Date.now() + 2.6e9).toISOString() },
  },
}
const SUN_USAGE = {
  usage: {
    rolling: { status: 'ok', percent: 10, resetsAt: new Date(Date.now() + 3.2e6).toISOString() },
    weekly: { status: 'ok', percent: 100, resetsAt: new Date(Date.now() + 2.6e8).toISOString() },
    monthly: { status: 'ok', percent: 20, resetsAt: new Date(Date.now() + 2.6e9).toISOString() },
  },
}

// 在 import App（连带 store）之前预置 localStorage
localStorage.setItem(
  'oug.v1',
  JSON.stringify({
    keys: [
      { id: 'k1', name: '张三', key: GOOD, last: null },
      { id: 'k2', name: '李四', key: BAD, last: null },
      { id: 'k3', name: '王五', key: WANG, last: null },
      { id: 'k4', name: '赵六', key: ZHAO, last: null },
      { id: 'k5', name: '孙七', key: SUN, last: null },
    ],
    settings: { v: 2, mode: 'custom', proxyUrl: 'https://mock.local/?url={url}', autoRefresh: 0, theme: 'auto', sortKey: 'weekly' },
  }),
)

const { default: App } = await import('../src/App.vue')

function mockFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, opts: RequestInit) => {
      expect(String(url)).toContain('mock.local')
      const auth = String((opts.headers as Record<string, string>)?.['Authorization'] ?? '')
      const key = auth.replace(/^Bearer\s+/i, '')
      if (key === BAD) {
        return new Response(JSON.stringify({ type: 'error', error: { type: 'AuthError', message: 'Unauthorized' } }), { status: 401 })
      }
      const body = key === WANG ? WANG_USAGE : key === ZHAO ? ZERO_USAGE : key === SUN ? SUN_USAGE : SAMPLE
      return new Response(JSON.stringify(body), { status: 200 })
    }),
  )
}

describe('App 集成', () => {
  beforeEach(() => {
    mockFetch()
  })

  it('添加 → 刷新 → weekly 排序 → 标红 → 删除 → 改名 → 排序切换 → 设置 全流程', async () => {
    const wrapper = mount(App)

    // 初始渲染
    expect(wrapper.findAll('.card')).toHaveLength(5)
    expect(wrapper.findAll('.stat .num')[0].text()).toBe('5')

    // 刷新
    const queryBtn = wrapper.findAll('button').find((b) => b.text().includes('刷新'))!
    await queryBtn.trigger('click')
    await flushPromises()
    await flushPromises()

    // weekly 排序：0<45<80 升序最前 → 0% 中间 → 100% 最后 → 错误垫底
    const cards = wrapper.findAll('.card')
    expect(cards).toHaveLength(5)
    expect(cards[0].text()).toContain('张三')
    expect(cards[1].text()).toContain('王五')
    expect(cards[2].text()).toContain('赵六')
    expect(cards[3].text()).toContain('孙七')
    expect(cards[4].text()).toContain('李四')

    // 受限标记：王五(rolling 100) + 孙七(weekly 100)
    expect(cards[1].classes()).toContain('limited')
    expect(cards[3].classes()).toContain('limited')
    expect(cards[0].classes()).not.toContain('limited')

    // 压缩布局：左列昵称+key 纵向，右侧三窗口一行
    const zhang = cards[0]
    expect(zhang.text()).toContain('12.5%')
    expect(zhang.findAll('.cell')).toHaveLength(3)
    const left = zhang.find('.left')
    const right = zhang.find('.right')
    expect(left.find('.name').text()).toContain('张三')
    expect(left.find('.keyline').exists()).toBe(true)
    expect(right.findAll('.cell')).toHaveLength(3)

    // 错误 Key 显示 401
    expect(cards[4].text()).toContain('401')

    // 统计：受限 2，正常 3
    const stats2 = wrapper.findAll('.stat .num').map((n) => n.text())
    expect(stats2[1]).toBe('3')
    expect(stats2[2]).toBe('2')

    // 删除王五（删除按钮固定在卡片右上角）
    const wang = cards[1]
    await wang.find('[title="删除"]').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.card')).toHaveLength(4)

    // 改昵称
    const zhang2 = wrapper.findAll('.card').find((c) => c.text().includes('张三'))!
    await zhang2.find('[title="编辑昵称"]').trigger('click')
    const input = zhang2.find('.name input')
    await input.setValue('张三改')
    await input.trigger('blur')
    await flushPromises()
    expect(wrapper.text()).toContain('张三改')

    // 批量添加 + 去重提示（录入后自动查询）
    const ta = wrapper.find('textarea')
    await ta.setValue('sk-new 新用户\n' + GOOD)
    await wrapper.find('.add-row button').trigger('click')
    await flushPromises()
    await flushPromises()
    expect(wrapper.findAll('.card')).toHaveLength(5)
    expect(wrapper.text()).toContain('跳过重复')
    const newCard = wrapper.findAll('.card').find((c) => c.text().includes('新用户'))!
    expect(newCard.text()).toContain('12.5%')

    // 切换排序：按昵称 → 阿式拼音序（李四 < 孙七 < 新用户 < 张三改 < 赵六）
    const sortSelect = wrapper.find('.sort-select')
    await sortSelect.setValue('name')
    const cards2 = wrapper.findAll('.card')
    expect(cards2[0].text()).toContain('李四')
    expect(cards2[1].text()).toContain('孙七')
    expect(cards2[4].text()).toContain('赵六')
    expect(JSON.parse(localStorage.getItem('oug.v1')!).settings.sortKey).toBe('name')

    // 切回 weekly
    await wrapper.find('.sort-select').setValue('weekly')

    // 设置弹窗：切到同源代理并保存
    await wrapper.findAll('button').find((b) => b.text().includes('设置'))!.trigger('click')
    const radio = wrapper.findAll('input[type="radio"]').find((r) => (r.element as HTMLInputElement).value === 'sameorigin')!
    await radio.setValue()
    await wrapper.findAll('.modal button').find((b) => b.text().includes('保存'))!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('设置已保存')
    const saved = JSON.parse(localStorage.getItem('oug.v1')!)
    expect(saved.settings.mode).toBe('sameorigin')

    wrapper.unmount()
  })

  it('主题切换：auto → light → dark → auto，并持久化', async () => {
    const wrapper = mount(App)
    const btn = wrapper.findAll('button').find((b) => b.text().includes('🌓'))!

    // 默认跟随系统：无 data-theme 属性
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)

    await btn.trigger('click') // auto → light
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(JSON.parse(localStorage.getItem('oug.v1')!).settings.theme).toBe('light')

    await btn.trigger('click') // light → dark
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')

    await btn.trigger('click') // dark → auto
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    expect(JSON.parse(localStorage.getItem('oug.v1')!).settings.theme).toBe('auto')

    wrapper.unmount()
  })
})
