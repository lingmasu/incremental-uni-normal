import type { GameConfig } from '../config'
import { add, D, dZero, mul, type Decimal } from '../utils/bigNumber'
import { computeProductionRates } from './production'
import type { GameState } from './types'

export const GRAVITY_UPGRADE_ID = 'gravity'
export const OFFLINE_GRAVITY_MULTIPLIER = 1.25

/** 弦模只能在线手动凝聚，离线不增长 */
const STRING_MODE_RESOURCE_ID = 'stringModes'

export type OfflineSkipReason = 'invalid-time' | 'clock-rollback' | 'zero-duration'

export interface OfflineSummary {
  applied: boolean
  reason: OfflineSkipReason | null
  durationSeconds: number
  energyGained: Decimal
  gravityBonusApplied: boolean
}

function skip(reason: OfflineSkipReason): OfflineSummary {
  return {
    applied: false,
    reason,
    durationSeconds: 0,
    energyGained: dZero(),
    gravityBonusApplied: false,
  }
}

/**
 * 按最后保存时间批量结算离线收益。
 * 只结算资源产量；不推进宇宙时间、阶段、游玩时长，也不自动购买或触发膨胀。
 * 引力解锁后离线产量按 125% 结算（设计文档：引力被动 +25%）。
 */
export function settleOffline(
  state: GameState,
  config: GameConfig,
  savedAt: number,
  now: number = Date.now(),
): OfflineSummary {
  if (!Number.isFinite(savedAt) || !Number.isFinite(now)) return skip('invalid-time')

  const elapsedMs = now - savedAt
  if (elapsedMs < 0) return skip('clock-rollback')

  const durationSeconds = elapsedMs / 1000
  if (!(durationSeconds > 0)) return skip('zero-duration')

  const gravityBonusApplied = (state.upgradeLevels[GRAVITY_UPGRADE_ID] ?? 0) > 0
  const multiplier = D(gravityBonusApplied ? OFFLINE_GRAVITY_MULTIPLIER : 1)
  const rates = computeProductionRates(state, config)

  let energyGained = dZero()
  for (const resource of config.resources) {
    if (resource.id === STRING_MODE_RESOURCE_ID) continue
    const rate = rates[resource.id]
    if (!rate || rate.lte(0)) continue
    const gain = mul(mul(rate, multiplier), durationSeconds)
    state.resources[resource.id] = add(state.resources[resource.id] ?? dZero(), gain)
    if (resource.id === 'energy') energyGained = gain
  }

  return {
    applied: true,
    reason: null,
    durationSeconds,
    energyGained,
    gravityBonusApplied,
  }
}

/** 不足 1 秒或没有任何能量收益时不打扰玩家；时间回拨始终提示。 */
export function shouldShowOfflineSummary(summary: OfflineSummary): boolean {
  if (!summary.applied) return summary.reason === 'clock-rollback'
  return summary.durationSeconds >= 1 && summary.energyGained.gt(0)
}
