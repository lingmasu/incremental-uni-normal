import { describe, expect, it } from 'vitest'
import { settleOffline, shouldShowOfflineSummary } from '../src/game/offline'
import { D } from '../src/utils/bigNumber'
import { createTestEngine, makeTestConfig } from './fixtures'

const config = makeTestConfig()
const T0 = 1_700_000_000_000
const HOUR = 3_600_000
const DAY = 86_400_000

describe('离线收益', () => {
  it('离线 1 小时按当前产量结算能量，其余进度冻结', () => {
    const engine = createTestEngine()
    engine.state.resources['energy'] = D(10)
    engine.state.resources['stringModes'] = D(100)
    engine.state.stats.playTimeSeconds = 5
    engine.state.universeTimePlanck = D(123)

    const summary = settleOffline(engine.state, config, T0, T0 + HOUR)

    expect(summary.applied).toBe(true)
    expect(summary.reason).toBeNull()
    expect(summary.durationSeconds).toBe(3600)
    expect(summary.energyGained.eq(3600)).toBe(true)
    expect(engine.state.resources['energy'].eq(3610)).toBe(true)

    // 弦模、阶段、宇宙时间、游玩时间都不因离线变化
    expect(engine.state.resources['stringModes'].eq(100)).toBe(true)
    expect(engine.state.stageId).toBe(0)
    expect(engine.state.universeTimePlanck.eq(123)).toBe(true)
    expect(engine.state.stats.playTimeSeconds).toBe(5)
    expect(engine.state.expansionTriggered).toBe(false)
  })

  it('购买引力后离线产量按 125% 结算', () => {
    const engine = createTestEngine()
    engine.state.upgradeLevels['gravity'] = 1
    engine.state.resources['energy'] = D(0)

    const summary = settleOffline(engine.state, config, T0, T0 + HOUR)

    expect(summary.applied).toBe(true)
    expect(summary.gravityBonusApplied).toBe(true)
    expect(summary.energyGained.eq(4500)).toBe(true)
    expect(engine.state.resources['energy'].eq(4500)).toBe(true)
  })

  it('离线时长不设上限，30 天按同一公式批量结算', () => {
    const engine = createTestEngine()
    engine.state.resources['energy'] = D(0)

    const summary = settleOffline(engine.state, config, T0, T0 + 30 * DAY)

    expect(summary.durationSeconds).toBe(30 * 86400)
    expect(summary.energyGained.eq(30 * 86400)).toBe(true)
    expect(engine.state.resources['energy'].eq(30 * 86400)).toBe(true)
  })

  it('弦模自动生产升级不会在离线期间产生弦模', () => {
    const engine = createTestEngine()
    engine.state.upgradeLevels['stringModeGen'] = 10
    engine.state.resources['stringModes'] = D(5)

    settleOffline(engine.state, config, T0, T0 + HOUR)

    expect(engine.state.resources['stringModes'].eq(5)).toBe(true)
  })

  it('能量达到膨胀阈值也不会自动触发宇宙膨胀', () => {
    const engine = createTestEngine()
    engine.state.resources['energy'] = D('1e9')

    const summary = settleOffline(engine.state, config, T0, T0 + HOUR)

    expect(summary.applied).toBe(true)
    expect(engine.state.expansionTriggered).toBe(false)
    expect(engine.state.stageId).toBe(0)
  })

  it('0B 阶段不会因离线自动推进到下一阶段', () => {
    const engine = createTestEngine()
    engine.state.stageId = 1
    engine.state.expansionTriggered = true
    engine.state.universeTimePlanck = D(0)

    settleOffline(engine.state, config, T0, T0 + 1000 * HOUR)

    expect(engine.state.stageId).toBe(1)
    expect(engine.state.universeTimePlanck.eq(0)).toBe(true)
  })

  it('系统时间回拨时不做结算并提示', () => {
    const engine = createTestEngine()
    engine.state.resources['energy'] = D(42)

    const summary = settleOffline(engine.state, config, T0, T0 - 1000)

    expect(summary.applied).toBe(false)
    expect(summary.reason).toBe('clock-rollback')
    expect(summary.energyGained.eq(0)).toBe(true)
    expect(engine.state.resources['energy'].eq(42)).toBe(true)
    expect(shouldShowOfflineSummary(summary)).toBe(true)
  })

  it('保存与载入同一时刻视为零时长，不结算也不提示', () => {
    const engine = createTestEngine()

    const summary = settleOffline(engine.state, config, T0, T0)

    expect(summary.applied).toBe(false)
    expect(summary.reason).toBe('zero-duration')
    expect(shouldShowOfflineSummary(summary)).toBe(false)
  })

  it('时间戳非法时跳过结算', () => {
    const engine = createTestEngine()
    engine.state.resources['energy'] = D(7)

    const summary = settleOffline(engine.state, config, Number.NaN, T0)

    expect(summary.applied).toBe(false)
    expect(summary.reason).toBe('invalid-time')
    expect(engine.state.resources['energy'].eq(7)).toBe(true)
  })

  it('不足 1 秒的收益不弹提示，但收益仍然入账', () => {
    const engine = createTestEngine()

    const summary = settleOffline(engine.state, config, T0, T0 + 500)

    expect(summary.applied).toBe(true)
    expect(engine.state.resources['energy'].eq(0.5)).toBe(true)
    expect(shouldShowOfflineSummary(summary)).toBe(false)
  })
})
