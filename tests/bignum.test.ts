import { describe, expect, it } from 'vitest'
import { Decimal, formatDecimal, formatDuration } from '../src/utils/bignum'

describe('formatDecimal', () => {
  it('普通数值按小数位数格式化并加千分位', () => {
    const value = new Decimal(1234.5678)
    expect(formatDecimal(value, 2)).toBe('1,234.57')
    expect(formatDecimal(value, 3)).toBe('1,234.568')
    expect(formatDecimal(value, 4)).toBe('1,234.5678')
  })

  it('零值保留小数位', () => {
    expect(formatDecimal(new Decimal(0), 2)).toBe('0.00')
  })

  it('负数保留符号与千分位', () => {
    expect(formatDecimal(new Decimal(-1234.5), 2)).toBe('-1,234.50')
  })

  it('大数使用科学计数法并保留尾数位数', () => {
    expect(formatDecimal(Decimal.pow(10, 100), 2)).toBe('1.00e100')
    expect(formatDecimal(new Decimal(1.5e15), 3)).toBe('1.500e15')
    expect(formatDecimal(Decimal.pow(10, 1e10), 2)).toBe('1.00e10000000000')
  })

  it('小数使用科学计数法', () => {
    expect(formatDecimal(Decimal.pow(10, -8), 2)).toBe('1.00e-8')
    expect(formatDecimal(new Decimal(0.0001234), 3)).toBe('1.234e-4')
  })

  it('非有限值直接显示', () => {
    expect(formatDecimal(Decimal.dInf, 2)).toBe('Infinity')
    expect(formatDecimal(Decimal.dNaN, 2)).toBe('NaN')
  })
})

describe('formatDuration', () => {
  it.each([
    [0, '0秒'],
    [59, '59秒'],
    [600, '10分'],
    [3661, '1小时1分'],
    [86400, '1天'],
    [90061, '1天1小时'],
  ])('%i 秒 → %s', (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected)
  })
})
