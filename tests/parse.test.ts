import { describe, expect, it } from 'vitest'
import { isKeyLimited, isWindowLimited, parseKeyLines, parseUsageResponse } from '../src/utils/parse'

describe('parseKeyLines', () => {
  it('解析纯 key 行', () => {
    expect(parseKeyLines('sk-abc123')).toEqual([{ key: 'sk-abc123', name: '' }])
  })

  it('解析 key + 昵称', () => {
    expect(parseKeyLines('sk-abc123 张三')).toEqual([{ key: 'sk-abc123', name: '张三' }])
  })

  it('解析 昵称 + key', () => {
    expect(parseKeyLines('张三 sk-abc123')).toEqual([{ key: 'sk-abc123', name: '张三' }])
  })

  it('支持多行与空行过滤', () => {
    expect(parseKeyLines('sk-1\n\n  \nsk-2 李四')).toEqual([
      { key: 'sk-1', name: '' },
      { key: 'sk-2', name: '李四' },
    ])
  })

  it('无昵称时使用默认昵称', () => {
    expect(parseKeyLines('sk-1', '默认')).toEqual([{ key: 'sk-1', name: '默认' }])
  })

  it('非 sk- 前缀的行整体视为 key', () => {
    expect(parseKeyLines('hello world')).toEqual([{ key: 'hello world', name: '' }])
  })
})

describe('parseUsageResponse', () => {
  it('401 → 无效 key 错误', async () => {
    const r = await parseUsageResponse({ status: 401, json: () => Promise.resolve({}) })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain('401')
  })

  it('API error 类型 → 透传错误消息', async () => {
    const r = await parseUsageResponse({
      status: 200,
      json: () => Promise.resolve({ type: 'error', error: { type: 'AuthError', message: 'Unauthorized' } }),
    })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain('Unauthorized')
  })

  it('缺少 usage 字段 → 格式错误', async () => {
    const r = await parseUsageResponse({ status: 200, json: () => Promise.resolve({ foo: 1 }) })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain('usage')
  })

  it('正常响应 → 返回窗口数据', async () => {
    const r = await parseUsageResponse({
      status: 200,
      json: () =>
        Promise.resolve({
          usage: { rolling: { status: 'ok', percent: 0, resetsAt: '2026-08-17T14:17:44.114Z' } },
        }),
    })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.data.rolling.percent).toBe(0)
  })
})

describe('受限判定', () => {
  it('percent >= 100 → 受限', () => {
    expect(isWindowLimited({ status: 'ok', percent: 100 })).toBe(true)
    expect(isWindowLimited({ status: 'ok', percent: 120.5 })).toBe(true)
    expect(isWindowLimited({ status: 'ok', percent: 99.9 })).toBe(false)
  })

  it('status 非 ok → 受限', () => {
    expect(isWindowLimited({ status: 'exceeded', percent: 42 })).toBe(true)
    expect(isWindowLimited({ status: 'ok', percent: 0 })).toBe(false)
  })

  it('isKeyLimited：任一窗口受限即受限', () => {
    expect(
      isKeyLimited({
        rolling: { status: 'ok', percent: 10 },
        weekly: { status: 'ok', percent: 100 },
        monthly: { status: 'ok', percent: 50 },
      }),
    ).toBe(true)
    expect(isKeyLimited({ rolling: { status: 'ok', percent: 10 } })).toBe(false)
    expect(isKeyLimited(null)).toBe(false)
    expect(isKeyLimited(undefined)).toBe(false)
  })
})
