import { describe, expect, it } from 'vitest'
import { STAGE0 } from '../src/config/stage0'
import {
  advanceStage0,
  condenseStringMode,
  cosmicTimeLabel,
  curvaturePrice,
  currentGroupIndex,
  darkMatterMultiplier,
  energyPerSecond,
  finalizeStage0,
  isReheatComplete,
  particleRatePerSecond,
  purchaseCurvature,
  purchaseExpansion,
  purchaseGravity,
  purchaseInflation,
  purchaseStrongForce,
  reheatProgressPerSecond,
  remainingStringModes,
  scaleLabel,
  settleOfflineStage0,
  timeScale,
  unlockParticle,
} from '../src/game/stage0'
import type { GameState } from '../src/game/types'
import { createInitialState, PARTICLE_IDS } from '../src/game/types'
import { Decimal } from '../src/utils/bignum'

const NOW = 1_700_000_000_000

function fresh(): GameState {
  return createInitialState(NOW)
}

function at0C(state: GameState = fresh()): GameState {
  state.phase = '0C'
  state.gravityUnlocked = true
  state.compressionLevel = 8
  state.inflationLevel = 0
  state.reheatProgress = new Decimal(0)
  return state
}

function at0D(state: GameState = fresh()): GameState {
  at0C(state)
  state.phase = '0D'
  state.reheatProgress = new Decimal(1)
  state.energy = new Decimal(0)
  return state
}

function unlock(id: (typeof PARTICLE_IDS)[number], state: GameState) {
  state.unlockedParticles[id] = true
  state.particles[id] = new Decimal(1000)
}

describe('开局与升级链', () => {
  it('0A 开局能量产量为 1 Eₚ/秒', () => {
    const state = fresh()
    expect(state.phase).toBe('0A')
    expect(timeScale(state).eq('0.1')).toBe(true)
    expect(energyPerSecond(state).eq(1)).toBe(true)
    expect(cosmicTimeLabel(state)).toBe('10^-44.00 秒')
  })

  it('购买引力与宇宙膨胀', () => {
    const state = fresh()
    state.energy = new Decimal(100)
    expect(purchaseGravity(state).ok).toBe(true)
    expect(state.energy.eq(95)).toBe(true)
    expect(state.gravityUnlocked).toBe(true)
    expect(purchaseExpansion(state).ok).toBe(true)
    expect(state.phase).toBe('0B')
    expect(state.energy.eq(45)).toBe(true)
    expect(purchaseGravity(state).ok).toBe(false)
  })

  it('时空曲率价格按 50×6 递增，8 级后 v=1e7', () => {
    const state = fresh()
    state.phase = '0B'
    state.gravityUnlocked = true
    state.energy = new Decimal('1e20')
    const prices: string[] = []
    for (let i = 0; i < 8; i += 1) {
      prices.push(curvaturePrice(state).toString())
      expect(purchaseCurvature(state).ok).toBe(true)
    }
    expect(prices).toEqual(['50', '300', '1800', '10800', '64800', '388800', '2332800', '13996800'])
    expect(state.compressionLevel).toBe(8)
    expect(timeScale(state).eq('1e7')).toBe(true)
    expect(purchaseCurvature(state).ok).toBe(false)
  })

  it('强核力需要 8 级曲率并进入 0C', () => {
    const state = fresh()
    state.phase = '0B'
    state.gravityUnlocked = true
    state.compressionLevel = 7
    state.energy = new Decimal('1e12')
    expect(purchaseStrongForce(state).ok).toBe(false)

    state.compressionLevel = 8
    state.energy = new Decimal('1e9')
    expect(purchaseStrongForce(state).ok).toBe(true)
    expect(state.phase).toBe('0C')
    expect(state.energy.eq(0)).toBe(true)
    expect(remainingStringModes(state)).toBe(18)
  })

  it('弦模单价 1e11，最多凝聚 18 个', () => {
    const state = at0C()
    state.energy = new Decimal('1e13')
    for (let i = 0; i < 18; i += 1) expect(condenseStringMode(state).ok).toBe(true)
    expect(state.stringModes).toBe(18)
    expect(remainingStringModes(state)).toBe(0)
    expect(condenseStringMode(state).ok).toBe(false)
  })

  it('空间暴胀将 v 提到 1e10，并在约 18 秒后进入 0D', () => {
    const state = at0C()
    state.energy = new Decimal('1e10')
    expect(purchaseInflation(state).ok).toBe(true)
    expect(state.inflationLevel).toBe(1)
    expect(timeScale(state).eq('1e10')).toBe(true)
    expect(reheatProgressPerSecond(state).toNumber()).toBeCloseTo(1e10 / 1.8e11, 10)

    const events = advanceStage0(state, 20, NOW)
    expect(state.phase).toBe('0D')
    expect(state.reheatProgress.eq(1)).toBe(true)
    expect(state.energy.eq(0)).toBe(true)
    expect(events.length).toBe(1)
  })
})

describe('0D 再加热', () => {
  it('能量保底 1e11 Eₚ/秒', () => {
    const state = at0D()
    advanceStage0(state, 1, NOW)
    expect(state.energy.eq('1e11')).toBe(true)
  })

  it('解锁暗物质消耗 1 弦模与能量，并产生 1 批', () => {
    const state = at0D()
    state.stringModes = 5
    state.energy = new Decimal('1e12')
    expect(unlockParticle(state, 'darkMatter', NOW).ok).toBe(true)
    expect(state.energy.eq('9e11')).toBe(true)
    expect(state.stringModes).toBe(4)
    expect(state.particles.darkMatter.eq(1000)).toBe(true)
    expect(currentGroupIndex(state)).toBe(2)

    expect(unlockParticle(state, 'up', NOW).ok).toBe(true)
    expect(state.energy.eq('7e11')).toBe(true)
    expect(state.particles.up.eq(1000)).toBe(true)
  })

  it('必须按组顺序解锁', () => {
    const state = at0D()
    state.stringModes = 5
    state.energy = new Decimal('1e12')
    expect(unlockParticle(state, 'up', NOW).ok).toBe(false)
    expect(unlockParticle(state, 'darkMatter', NOW).ok).toBe(true)
    expect(unlockParticle(state, 'charm', NOW).ok).toBe(false)
  })

  it('暗物质加成 0.002%/个，最多 +20%', () => {
    const state = at0D()
    unlock('darkMatter', state)
    state.particles.darkMatter = new Decimal(5000)
    expect(darkMatterMultiplier(state).toNumber()).toBeCloseTo(1.1, 10)
    state.particles.darkMatter = new Decimal(10000)
    expect(darkMatterMultiplier(state).toNumber()).toBeCloseTo(1.2, 10)
    state.particles.darkMatter = new Decimal(20000)
    expect(darkMatterMultiplier(state).toNumber()).toBeCloseTo(1.2, 10)
  })

  it('自动生产只作用于已解锁粒子', () => {
    const state = at0D()
    unlock('darkMatter', state)
    const rate = particleRatePerSecond(state).toNumber()
    advanceStage0(state, 10, NOW)
    expect(state.particles.darkMatter.toNumber()).toBeCloseTo(1000 + rate * 10, 0)
    expect(state.particles.up.eq(0)).toBe(true)
    expect(state.energy.gt(0)).toBe(true)
  })

  it('18 种都达到 1 批后完成并清空能量', () => {
    const state = at0D()
    for (const id of PARTICLE_IDS) unlock(id, state)
    expect(isReheatComplete(state)).toBe(true)
    const events = advanceStage0(state, 0.1, NOW)
    expect(state.phase).toBe('complete')
    expect(state.energy.eq(0)).toBe(true)
    expect(energyPerSecond(state).eq(0)).toBe(true)
    expect(state.stage0CompletedAt).toBe(NOW)
    expect(events.length).toBe(1)
  })

  it('解锁最后一种粒子时立即完成', () => {
    const state = at0D()
    state.stringModes = 1
    state.energy = new Decimal('1e13')
    for (const id of PARTICLE_IDS) {
      if (id !== 'higgs') unlock(id, state)
    }
    expect(finalizeStage0(state, NOW)).toBe(false)
    expect(unlockParticle(state, 'higgs', NOW).ok).toBe(true)
    expect(state.phase).toBe('complete')
    expect(state.stage0CompletedAt).toBe(NOW)
  })
})

describe('离线结算', () => {
  it('0A 有引力时按 125% 结算', () => {
    const state = fresh()
    state.gravityUnlocked = true
    state.lastSaveAt = NOW
    const result = settleOfflineStage0(state, NOW + 3_600_000)
    expect(result.seconds).toBe(3600)
    expect(result.energyGained.eq(4500)).toBe(true)
    expect(state.energy.eq(4500)).toBe(true)
    expect(state.lastSaveAt).toBe(NOW + 3_600_000)
  })

  it('0C 离线只结算能量，再加热进度冻结', () => {
    const state = at0C()
    state.reheatProgress = new Decimal('0.2')
    state.lastSaveAt = NOW
    const result = settleOfflineStage0(state, NOW + 1_000_000)
    expect(state.reheatProgress.toNumber()).toBeCloseTo(0.2, 10)
    expect(state.phase).toBe('0C')
    expect(result.energyGained.eq('1.25e11')).toBe(true)
  })

  it('0D 离线按已解锁粒子结算，不自动解锁', () => {
    const state = at0D()
    unlock('darkMatter', state)
    state.lastSaveAt = NOW
    const expected = particleRatePerSecond(state).mul(100).mul(1.25)
    const result = settleOfflineStage0(state, NOW + 100_000)
    expect(result.particleGained.toNumber()).toBeCloseTo(expected.toNumber(), 6)
    expect(state.particles.darkMatter.toNumber()).toBeCloseTo(1000 + expected.toNumber(), 6)
    expect(state.particles.up.eq(0)).toBe(true)
    expect(currentGroupIndex(state)).toBe(2)
  })

  it('0D 离线后满足条件会补结算完成', () => {
    const state = at0D()
    for (const id of PARTICLE_IDS) unlock(id, state)
    state.lastSaveAt = NOW
    const result = settleOfflineStage0(state, NOW + 10_000)
    expect(result.completed).toBe(true)
    expect(state.phase).toBe('complete')
    expect(state.energy.eq(0)).toBe(true)
  })

  it('系统时间回拨时不结算', () => {
    const state = fresh()
    state.energy = new Decimal(10)
    state.lastSaveAt = NOW + 1000
    const result = settleOfflineStage0(state, NOW)
    expect(result.clockRollback).toBe(true)
    expect(result.energyGained.eq(0)).toBe(true)
    expect(state.energy.eq(10)).toBe(true)
    expect(state.lastSaveAt).toBe(NOW)
  })
})

describe('显示派生值', () => {
  it('宇宙时间随阶段推进', () => {
    const state = fresh()
    state.energy = new Decimal(50)
    expect(cosmicTimeLabel(state)).toBe('10^-43.00 秒')

    state.phase = '0B'
    state.compressionLevel = 8
    expect(cosmicTimeLabel(state)).toBe('10^-36.00 秒')

    state.phase = '0C'
    state.reheatProgress = new Decimal(1)
    expect(cosmicTimeLabel(state)).toBe('10^-32.00 秒')

    state.phase = '0D'
    expect(cosmicTimeLabel(state)).toBe('10^-32.00 秒')
  })

  it('宇宙尺度随暴胀进度变化', () => {
    const state = at0C()
    expect(scaleLabel(state)).toBe('1（未暴胀）')
    state.inflationLevel = 1
    state.reheatProgress = new Decimal(0)
    expect(scaleLabel(state)).toBe('10^0.00')
    state.reheatProgress = new Decimal('0.5')
    expect(scaleLabel(state)).toBe('10^13.00')
    state.phase = '0D'
    expect(scaleLabel(state)).toBe('10^26')
  })

  it('弦模成本常量符合方案', () => {
    expect(STAGE0.stringModeCost.eq('1e11')).toBe(true)
    expect(STAGE0.stringModeCap).toBe(18)
  })
})
