import { describe, expect, it } from 'vitest'
import { createSaveFile, decodeSave, encodeSave } from '../src/game/save'
import type { GameState } from '../src/game/types'
import { createInitialState, PARTICLE_IDS } from '../src/game/types'
import { Decimal } from '../src/utils/bignum'

const NOW = 1_700_000_000_000

function sampleState(): GameState {
  const state = createInitialState(NOW)
  state.phase = '0D'
  state.gravityUnlocked = true
  state.compressionLevel = 8
  state.inflationLevel = 1
  state.reheatProgress = new Decimal(1)
  state.stringModes = 0
  state.energy = new Decimal('1234.5')
  state.settings.decimals = 3
  state.settings.autoSave = false
  state.unlockedParticles.darkMatter = true
  state.particles.darkMatter = new Decimal(5000)
  state.unlockedParticles.up = true
  state.particles.up = new Decimal(2000)
  return state
}

describe('存档序列化', () => {
  it('导出后可原样导入', () => {
    const result = decodeSave(encodeSave(createSaveFile(sampleState(), NOW + 1000)))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.repaired).toBe(false)
    expect(result.state.phase).toBe('0D')
    expect(result.state.energy.eq(new Decimal('1234.5'))).toBe(true)
    expect(result.state.compressionLevel).toBe(8)
    expect(result.state.inflationLevel).toBe(1)
    expect(result.state.unlockedParticles.darkMatter).toBe(true)
    expect(result.state.particles.darkMatter.eq(5000)).toBe(true)
    expect(result.state.particles.up.eq(2000)).toBe(true)
    expect(result.state.settings).toEqual({ autoSave: false, decimals: 3 })
    expect(result.state.lastSaveAt).toBe(NOW)
    expect(result.savedAt).toBe(NOW + 1000)
  })

  it('能量被篡改时校验和失败', () => {
    const file = createSaveFile(sampleState())
    const parsed = JSON.parse(encodeSave(file))
    parsed.state.energy = '9e99'
    const result = decodeSave(JSON.stringify(parsed))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain('校验和')
  })

  it('阶段字段被篡改时校验和失败', () => {
    const file = createSaveFile(sampleState())
    const parsed = JSON.parse(encodeSave(file))
    parsed.state.phase = '0C'
    const result = decodeSave(JSON.stringify(parsed))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain('校验和')
  })

  it('版本不兼容时拒绝', () => {
    const file = createSaveFile(sampleState())
    const parsed = JSON.parse(encodeSave(file))
    parsed.version = 999
    const result = decodeSave(JSON.stringify(parsed))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain('版本')
  })

  it('旧版 v1 存档被拒绝', () => {
    const file = JSON.parse(encodeSave(createSaveFile(sampleState())))
    file.version = 1
    const result = decodeSave(JSON.stringify(file))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain('版本')
  })

  it('非法小数位数回落到 2 位', () => {
    const state = sampleState()
    state.settings.decimals = 5 as unknown as GameState['settings']['decimals']
    const result = decodeSave(encodeSave(createSaveFile(state)))
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.state.settings.decimals).toBe(2)
  })

  it('负数能量视为损坏', () => {
    const state = sampleState()
    state.energy = new Decimal(-1)
    const result = decodeSave(encodeSave(createSaveFile(state)))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain('能量')
  })

  it('非法 JSON 被拒绝', () => {
    const result = decodeSave('{oops')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain('JSON')
  })

  it('缺少 state 字段被拒绝', () => {
    const result = decodeSave(JSON.stringify({ version: 2, savedAt: NOW, checksum: 'x' }))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain('state')
  })

  it('已解锁但不足 1 批的粒子被补到 1000', () => {
    const state = sampleState()
    state.particles.up = new Decimal(0)
    const result = decodeSave(encodeSave(createSaveFile(state)))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.repaired).toBe(true)
    expect(result.state.particles.up.eq(1000)).toBe(true)
  })

  it('0D 阶段缺少曲率与再加热进度时自动修复', () => {
    const state = sampleState()
    state.compressionLevel = 2
    state.reheatProgress = new Decimal('0.2')
    const result = decodeSave(encodeSave(createSaveFile(state)))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.repaired).toBe(true)
    expect(result.state.compressionLevel).toBe(8)
    expect(result.state.reheatProgress.eq(1)).toBe(true)
  })

  it('弦模持有量与已解锁粒子合计超过 18 时截断', () => {
    const state = sampleState()
    state.stringModes = 18
    const result = decodeSave(encodeSave(createSaveFile(state)))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.repaired).toBe(true)
    const unlocked = PARTICLE_IDS.filter((id) => result.state.unlockedParticles[id]).length
    expect(result.state.stringModes).toBe(18 - unlocked)
  })

  it('完成阶段会清空能量并补完成时间', () => {
    const state = sampleState()
    state.phase = 'complete'
    state.energy = new Decimal(5)
    state.stage0CompletedAt = null
    const result = decodeSave(encodeSave(createSaveFile(state)))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.repaired).toBe(true)
    expect(result.state.energy.eq(0)).toBe(true)
    expect(result.state.stage0CompletedAt).toBe(NOW)
  })
})
