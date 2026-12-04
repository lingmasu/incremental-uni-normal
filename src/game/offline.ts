import type { GameConfig, ParticleId } from '../config'
import {
  add,
  D,
  dZero,
  max,
  mul,
  type Decimal,
} from '../utils/bigNumber'
import { createParticleRecord } from './initialState'
import {
  allParticlesProduced,
  getEnergyProduction,
  getParticleAutoProductionRate,
  getTimeFlow,
} from './phase0'
import { activatePhase1State, advancePhase1, isPhase1Stage } from './phase1'
import type { GameState } from './types'

export type OfflineSkipReason = 'invalid-time' | 'clock-rollback' | 'zero-duration'

export interface OfflineSummary {
  applied: boolean
  reason: OfflineSkipReason | null
  durationSeconds: number
  energyGained: Decimal
  particleGained: Record<ParticleId, Decimal>
  totalParticlesGained: Decimal
  gravityBonusApplied: boolean
  completedPhase0: boolean
  completedPhase1: boolean
}

function emptyParticleGains(config: GameConfig): Record<ParticleId, Decimal> {
  return createParticleRecord<Decimal>(config, () => dZero())
}

function skip(config: GameConfig, reason: OfflineSkipReason): OfflineSummary {
  return {
    applied: false,
    reason,
    durationSeconds: 0,
    energyGained: dZero(),
    particleGained: emptyParticleGains(config),
    totalParticlesGained: dZero(),
    gravityBonusApplied: false,
    completedPhase0: false,
    completedPhase1: false,
  }
}

/**
 * 按最后保存时间批量结算离线收益。
 * 只结算能量、宇宙时间与已解锁粒子的自动产生；不推进再加热进度、阶段或游玩时长，
 * 也不自动购买、凝聚弦模或解锁粒子。
 * 引力解锁后离线产量按 125% 结算（设计文档：引力被动 +25%）。
 */
export function settleOffline(
  state: GameState,
  config: GameConfig,
  savedAt: number,
  now: number = Date.now(),
): OfflineSummary {
  if (!Number.isFinite(savedAt) || !Number.isFinite(now)) {
    return skip(config, 'invalid-time')
  }

  const elapsedMs = now - savedAt
  if (elapsedMs < 0) return skip(config, 'clock-rollback')

  const durationSeconds = elapsedMs / 1000
  if (!(durationSeconds > 0)) return skip(config, 'zero-duration')

  // 兼容旧存档：complete 是过渡态，离线结算前先衔接 1A。
  if (state.phase === 'complete') {
    activatePhase1State(state, config)
  }

  const phase1Active =
    state.phase1.entered &&
    (isPhase1Stage(state.phase) || state.phase === 'complete1')
  if (phase1Active) {
    const beforeEnergy = state.energy
    const beforePhase = state.phase
    const beforeParticles = createParticleRecord<Decimal>(config, (id) =>
      D(state.particles[id] ?? dZero()),
    )
    const stepSeconds = Math.max(60, durationSeconds / 1000)
    let remaining = durationSeconds
    while (remaining > 0) {
      const step = Math.min(stepSeconds, remaining)
      advancePhase1(state, config, step, { offline: true })
      remaining -= step
    }

    const particleGained = emptyParticleGains(config)
    let totalParticlesGained = dZero()
    for (const particle of config.particles) {
      const gain = max(
        dZero(),
        (state.particles[particle.id] ?? dZero()).sub(beforeParticles[particle.id]),
      )
      particleGained[particle.id] = gain
      totalParticlesGained = add(totalParticlesGained, gain)
    }

    return {
      applied: true,
      reason: null,
      durationSeconds,
      energyGained: max(dZero(), state.energy.sub(beforeEnergy)),
      particleGained,
      totalParticlesGained,
      gravityBonusApplied: state.gravityUnlocked,
      completedPhase0: false,
      completedPhase1: beforePhase !== 'complete1' && state.phase === 'complete1',
    }
  }

  const gravityBonusApplied = state.gravityUnlocked
  const multiplier = D(gravityBonusApplied ? config.phase0.offlineGravityMultiplier : 1)

  const energyGained = mul(mul(getEnergyProduction(state, config), multiplier), durationSeconds)
  state.energy = add(state.energy, energyGained)

  if (state.phase !== 'complete') {
    state.universeTime = add(
      state.universeTime,
      mul(
        mul(getTimeFlow(state, config), config.phase0.planckTimeSeconds),
        durationSeconds,
      ),
    )
  }

  const particleGained = emptyParticleGains(config)
  let totalParticlesGained = dZero()
  if (state.phase === '0D') {
    const rate = mul(getParticleAutoProductionRate(state, config), multiplier)
    if (rate.gt(0)) {
      for (const particle of config.particles) {
        if (!state.unlockedParticles[particle.id]) continue
        const gain = mul(rate, durationSeconds)
        particleGained[particle.id] = gain
        state.particles[particle.id] = add(
          state.particles[particle.id] ?? dZero(),
          gain,
        )
        totalParticlesGained = add(totalParticlesGained, gain)
      }
    }
  }

  let completedPhase0 = false
  if (state.phase === '0D' && allParticlesProduced(state, config)) {
    state.phase = 'complete'
    completedPhase0 = true
    if (state.stats.phase0CompletedAtSeconds === null) {
      state.stats.phase0CompletedAtSeconds = state.stats.playTimeSeconds
    }
    if (!state.stats.firstCompletedGroup) {
      state.stats.firstCompletedGroup = config.particleGroups[0]?.id ?? null
    }
    // 与在线一致：第0阶段完成后直接衔接 1A。
    activatePhase1State(state, config)
  }

  return {
    applied: true,
    reason: null,
    durationSeconds,
    energyGained,
    particleGained,
    totalParticlesGained,
    gravityBonusApplied,
    completedPhase0,
    completedPhase1: false,
  }
}

/** 不足 1 秒或没有任何收益时不打扰玩家；时间回拨始终提示。 */
export function shouldShowOfflineSummary(summary: OfflineSummary): boolean {
  if (!summary.applied) return summary.reason === 'clock-rollback'
  return (
    summary.durationSeconds >= 1 &&
    (summary.energyGained.gt(0) || summary.totalParticlesGained.gt(0))
  )
}
