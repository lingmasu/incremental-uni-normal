import Decimal from '../vendor/break_eternity/break_eternity.js'
import { PARTICLE_DEF_MAP, PARTICLE_GROUPS, STAGE0, groupOfParticle } from '../config/stage0'
import type { GameState, ParticleId, Phase } from './types'
import { PARTICLE_IDS } from './types'

export type PurchaseResult = { ok: true; message: string } | { ok: false; error: string }

export interface OfflineSettlement {
  seconds: number
  energyGained: Decimal
  particleGained: Decimal
  clockRollback: boolean
  completed: boolean
}

export function hasStrongForce(phase: Phase): boolean {
  return phase === '0C' || phase === '0D' || phase === 'complete'
}

export function timeScale(state: GameState): Decimal {
  return new Decimal(0.1).mul(Decimal.pow(10, state.compressionLevel + 3 * state.inflationLevel))
}

export function darkMatterMultiplier(state: GameState): Decimal {
  const count = state.particles.darkMatter
  const capped = count.gt(STAGE0.darkMatterCapCount) ? STAGE0.darkMatterCapCount : count
  const bonus = STAGE0.darkMatterPerUnit.mul(capped)
  return new Decimal(1).add(bonus.gt(STAGE0.darkMatterCapBonus) ? STAGE0.darkMatterCapBonus : bonus)
}

export function baseEnergyPerSecond(state: GameState): Decimal {
  const flow = new Decimal(10).mul(timeScale(state))
  if (state.phase === '0D') return flow.lt(STAGE0.zeroDEnergyFloor) ? STAGE0.zeroDEnergyFloor : flow
  return flow
}

export function energyPerSecond(state: GameState): Decimal {
  if (state.phase === 'complete') return new Decimal(0)
  return baseEnergyPerSecond(state).mul(darkMatterMultiplier(state))
}

export function particleRatePerSecond(state: GameState): Decimal {
  return energyPerSecond(state).div(STAGE0.particleRateDivisor).mul(STAGE0.particleBatch)
}

export function reheatProgressPerSecond(state: GameState): Decimal {
  return timeScale(state).div(STAGE0.reheatDivisor)
}

export function unlockedCount(state: GameState): number {
  let count = 0
  for (const id of PARTICLE_IDS) if (state.unlockedParticles[id]) count += 1
  return count
}

export function remainingStringModes(state: GameState): number {
  return Math.max(0, STAGE0.stringModeCap - state.stringModes - unlockedCount(state))
}

export function currentGroupIndex(state: GameState): number {
  const group = PARTICLE_GROUPS.find((item) => item.members.some((id) => !state.unlockedParticles[id]))
  return group ? group.index : PARTICLE_GROUPS.length + 1
}

export function completedGroupCount(state: GameState): number {
  return PARTICLE_GROUPS.filter((group) => group.members.every((id) => state.unlockedParticles[id])).length
}

export function totalParticles(state: GameState): Decimal {
  let total = new Decimal(0)
  for (const id of PARTICLE_IDS) total = total.add(state.particles[id])
  return total
}

export function isReheatComplete(state: GameState): boolean {
  return PARTICLE_IDS.every(
    (id) => state.unlockedParticles[id] && state.particles[id].gte(STAGE0.particleBatch),
  )
}

export function cosmicTimeExponent(state: GameState): number {
  switch (state.phase) {
    case '0A':
      return Math.min(-44 + state.energy.toNumber() / 50, -43)
    case '0B':
      return -43 + (7 * state.compressionLevel) / STAGE0.curvatureMax
    case '0C':
      return -36 + 4 * state.reheatProgress.toNumber()
    default:
      return -32
  }
}

export function cosmicTimeLabel(state: GameState): string {
  return `10^${cosmicTimeExponent(state).toFixed(2)} 秒`
}

export function scaleLabel(state: GameState): string {
  if (state.inflationLevel === 0) return '1（未暴胀）'
  if (state.phase === '0D' || state.phase === 'complete') return '10^26'
  const p = state.reheatProgress.toNumber()
  return `10^${(26 * (3 * p * p - 2 * p * p * p)).toFixed(2)}`
}

export function curvaturePrice(state: GameState): Decimal {
  return STAGE0.curvatureBaseCost.mul(Math.pow(STAGE0.curvatureGrowth, state.compressionLevel))
}

export function strongForceAvailable(state: GameState): boolean {
  return state.phase === '0B' && state.compressionLevel === STAGE0.curvatureMax
}

export function stageGoal(phase: Phase): string {
  switch (phase) {
    case '0A':
      return '购买引力，再购买宇宙膨胀，让宇宙开始膨胀。'
    case '0B':
      return '将时空曲率升到 8 级，然后购买强核力。'
    case '0C':
      return '购买空间暴胀，把再加热进度推到 100%。'
    case '0D':
      return '解锁全部 18 种基本粒子，并让每种至少产生 1 批（1,000 个）。'
    default:
      return '再加热完成，全部基本粒子已带入第 1 阶段。'
  }
}

export function purchaseGravity(state: GameState): PurchaseResult {
  if (state.phase !== '0A') return { ok: false, error: '当前阶段无法购买引力' }
  if (state.gravityUnlocked) return { ok: false, error: '引力已解锁' }
  if (state.energy.lt(STAGE0.gravityCost)) return { ok: false, error: '能量不足' }
  state.energy = state.energy.sub(STAGE0.gravityCost)
  state.gravityUnlocked = true
  return { ok: true, message: '引力已解锁' }
}

export function purchaseExpansion(state: GameState): PurchaseResult {
  if (state.phase !== '0A') return { ok: false, error: '当前阶段无法启动宇宙膨胀' }
  if (!state.gravityUnlocked) return { ok: false, error: '需要先解锁引力' }
  if (state.energy.lt(STAGE0.expansionCost)) return { ok: false, error: '能量不足' }
  state.energy = state.energy.sub(STAGE0.expansionCost)
  state.phase = '0B'
  return { ok: true, message: '宇宙开始膨胀' }
}

export function purchaseCurvature(state: GameState): PurchaseResult {
  if (state.phase !== '0B') return { ok: false, error: '当前阶段无法升级时空曲率' }
  if (state.compressionLevel >= STAGE0.curvatureMax) return { ok: false, error: '时空曲率已达 8 级' }
  const price = curvaturePrice(state)
  if (state.energy.lt(price)) return { ok: false, error: '能量不足' }
  state.energy = state.energy.sub(price)
  state.compressionLevel += 1
  return { ok: true, message: `时空曲率提升到 ${state.compressionLevel} 级` }
}

export function purchaseStrongForce(state: GameState): PurchaseResult {
  if (!strongForceAvailable(state)) return { ok: false, error: '需要先把时空曲率升到 8 级' }
  if (state.energy.lt(STAGE0.strongForceCost)) return { ok: false, error: '能量不足' }
  state.energy = state.energy.sub(STAGE0.strongForceCost)
  state.phase = '0C'
  return { ok: true, message: '强核力已购买，弦模可以开始凝聚' }
}

export function purchaseInflation(state: GameState): PurchaseResult {
  if (state.phase !== '0C') return { ok: false, error: '当前阶段无法购买空间暴胀' }
  if (state.inflationLevel >= 1) return { ok: false, error: '空间暴胀已购买' }
  if (state.energy.lt(STAGE0.inflationCost)) return { ok: false, error: '能量不足' }
  state.energy = state.energy.sub(STAGE0.inflationCost)
  state.inflationLevel = 1
  return { ok: true, message: '空间暴胀开始' }
}

export function condenseStringMode(state: GameState): PurchaseResult {
  if (!hasStrongForce(state.phase)) return { ok: false, error: '购买强核力后才能凝聚弦模' }
  if (remainingStringModes(state) <= 0) return { ok: false, error: '弦模总量已达上限 18' }
  if (state.energy.lt(STAGE0.stringModeCost)) return { ok: false, error: '能量不足' }
  state.energy = state.energy.sub(STAGE0.stringModeCost)
  state.stringModes += 1
  return { ok: true, message: `凝聚了 1 个弦模（持有 ${state.stringModes} 个）` }
}

export function unlockParticle(state: GameState, id: ParticleId, now: number): PurchaseResult {
  if (state.phase !== '0D') return { ok: false, error: '尚未进入再加热阶段' }
  if (state.unlockedParticles[id]) return { ok: false, error: '该粒子已解锁' }
  const group = groupOfParticle(id)
  if (group.index !== currentGroupIndex(state)) return { ok: false, error: '需要先完成上一组' }
  if (state.stringModes < 1) return { ok: false, error: '需要 1 个弦模' }
  if (state.energy.lt(group.price)) return { ok: false, error: '能量不足' }

  state.energy = state.energy.sub(group.price)
  state.stringModes -= 1
  state.unlockedParticles[id] = true
  state.particles[id] = state.particles[id].add(STAGE0.particleBatch)

  const message = `${PARTICLE_DEF_MAP[id].name}已产生`
  finalizeStage0(state, now)
  return { ok: true, message }
}

export function finalizeStage0(state: GameState, now: number): boolean {
  if (state.phase !== '0D') return false
  if (!isReheatComplete(state)) return false
  state.phase = 'complete'
  state.energy = new Decimal(0)
  state.stage0CompletedAt = now
  return true
}

function enter0D(state: GameState): void {
  state.phase = '0D'
  state.energy = new Decimal(0)
  state.reheatProgress = new Decimal(1)
}

export function advanceStage0(state: GameState, dtSeconds: number, now: number): string[] {
  const events: string[] = []
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return events

  switch (state.phase) {
    case '0A':
    case '0B': {
      state.energy = state.energy.add(energyPerSecond(state).mul(dtSeconds))
      break
    }
    case '0C': {
      state.energy = state.energy.add(energyPerSecond(state).mul(dtSeconds))
      const progress = state.reheatProgress.add(reheatProgressPerSecond(state).mul(dtSeconds))
      state.reheatProgress = progress.gt(1) ? new Decimal(1) : progress
      if (state.reheatProgress.gte(1)) {
        enter0D(state)
        events.push('再加热开始：进入 0D，能量归零')
      }
      break
    }
    case '0D': {
      const rate = energyPerSecond(state)
      state.energy = state.energy.add(rate.mul(dtSeconds))
      const particleGain = particleRatePerSecond(state).mul(dtSeconds)
      for (const id of PARTICLE_IDS) {
        if (state.unlockedParticles[id]) state.particles[id] = state.particles[id].add(particleGain)
      }
      if (finalizeStage0(state, now)) events.push('18 种基本粒子已产生，再加热完成')
      break
    }
    case 'complete':
      break
  }

  return events
}

export function settleOfflineStage0(state: GameState, now: number): OfflineSettlement {
  const zero = new Decimal(0)
  const elapsedMs = now - state.lastSaveAt

  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
    state.lastSaveAt = now
    return {
      seconds: 0,
      energyGained: zero,
      particleGained: zero,
      clockRollback: true,
      completed: false,
    }
  }
  if (elapsedMs === 0) {
    const completed = finalizeStage0(state, now)
    return { seconds: 0, energyGained: zero, particleGained: zero, clockRollback: false, completed }
  }

  const seconds = elapsedMs / 1000
  const boost = state.gravityUnlocked ? new Decimal(1.25) : new Decimal(1)
  let energyGained = new Decimal(0)
  let particleGained = new Decimal(0)
  let completed = false

  if (state.phase === '0A' || state.phase === '0B' || state.phase === '0C') {
    energyGained = energyPerSecond(state).mul(seconds).mul(boost)
    state.energy = state.energy.add(energyGained)
  } else if (state.phase === '0D') {
    energyGained = energyPerSecond(state).mul(seconds).mul(boost)
    particleGained = particleRatePerSecond(state).mul(seconds).mul(boost)
    state.energy = state.energy.add(energyGained)
    for (const id of PARTICLE_IDS) {
      if (state.unlockedParticles[id]) state.particles[id] = state.particles[id].add(particleGained)
    }
    completed = finalizeStage0(state, now)
  }

  state.lastSaveAt = now
  return { seconds, energyGained, particleGained, clockRollback: false, completed }
}
