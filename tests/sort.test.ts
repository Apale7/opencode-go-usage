import { describe, expect, it } from 'vitest'
import type { KeyItem } from '../src/types'
import { sortKeys } from '../src/utils/sort'

function key(id: string, name: string, weekly?: number | null, err = false): KeyItem {
  return {
    id,
    name,
    key: `sk-${id}`,
    last: err
      ? { ok: false, error: 'boom', at: '2026-08-17T00:00:00Z' }
      : weekly === undefined
        ? null
        : { ok: true, data: { rolling: { status: 'ok', percent: 10 }, weekly: { status: 'ok', percent: weekly } }, at: '2026-08-17T00:00:00Z' },
  }
}

describe('sortKeys：按 weekly 分组排序', () => {
  it('0-100% 升序最前 → 0% 中间 → 100% 最后 → 无数据/错误垫底', () => {
    const items = [
      key('a', 'AAA', 100), // 组2
      key('b', 'BBB', 0), // 组1
      key('c', 'CCC', 45), // 组0
      key('d', 'DDD', 12.5), // 组0
      key('e', 'EEE', 80), // 组0
      key('f', 'FFF', null), // 组3 未查询
      key('g', 'GGG', 45, true), // 组3 查询失败（无数据）
    ]
    const sorted = sortKeys(items, 'weekly')
    expect(sorted.map((k) => k.id)).toEqual(['d', 'c', 'e', 'b', 'a', 'f', 'g'])
    // 组0 升序: 12.5(d) → 45(c) → 80(e)；组1: 0(b)；组2: 100(a)；组3: 未查询(f)、失败(g)
  })

  it('同组同百分比按昵称次级排序保证稳定', () => {
    const items = [key('a', 'Bob', 45), key('b', 'Alice', 45)]
    expect(sortKeys(items, 'weekly').map((k) => k.id)).toEqual(['b', 'a']) // Alice < Bob
  })

  it('monthly / rolling 使用对应窗口', () => {
    const items: KeyItem[] = [
      { ...key('a', '阿A'), last: { ok: true, data: { monthly: { status: 'ok', percent: 100 } }, at: '' } },
      { ...key('b', '阿B'), last: { ok: true, data: { monthly: { status: 'ok', percent: 30 } }, at: '' } },
      { ...key('c', '阿C'), last: { ok: true, data: { monthly: { status: 'ok', percent: 0 } }, at: '' } },
    ]
    expect(sortKeys(items, 'monthly').map((k) => k.id)).toEqual(['b', 'c', 'a'])
  })

  it('按昵称排序', () => {
    const items = [key('a', 'Bob'), key('b', 'Alice'), key('c', 'Carol')]
    expect(sortKeys(items, 'name').map((k) => k.id)).toEqual(['b', 'a', 'c']) // Alice < Bob < Carol
  })
})
