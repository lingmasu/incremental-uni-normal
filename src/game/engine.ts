import { UNIVERSE_TIME_SECONDS, type ExciterId, type GameConfig, type ParticleId, type Phase, type ResonanceId, type TuningId } from '../config'
import { validateConfig } from '../config/validate'
import {
  D,
  add,
  dZero,
  max,
  pow,
  type Decimal,
  type DecimalSource,
} from '../utils/bigNumber'
import { createInitialState } from './initialState'
import {
  getCompletedGroupCount,
  getCosmicScale,
  getCurrentGroup,
  getCurvatureCost,
  getDarkMatterMultiplier,
  getEnergyProduction,
  getParticleAutoProductionRate,
  getParticleUnlockCost,
  getParticleUnlockState,
  getPhaseProgress,
  getReheatProgressNumber,
  getStringModesRemaining,
  getStringModeCost,
  getTimeFlow,
  getTotalParticleCount,
  getUniverseTimeSeconds,
  getUnlockedParticleCount,
  isGroupCompleted,
  shouldCompletePhase0,
  type PhaseProgress,
} from './phase0'
import {
  RESONANCE_IDS,
  TUNING_IDS,
  advancePhase1,
  checkPhase1Transition,
  countActivatedResonances,
  countRefinements,
  getAssemblySpeed,
  getBindingRefundRate,
  getConfinement,
  getEffectiveStability,
  getHeatBalanceMultiplier,
  getHeatBalanceRatio,
  getNucleonEnergyCost,
  getPhase1EnergyProduction,
  getPhase1GluonRate,
  getPhase1HeavyRate,
  getPhase1LineRate,
  getPhase1ParticleRate,
  getPhase1Progress,
  getPhase1TimeFlowK,
  getPreheatStepCost,
  getPreheatTotalCost,
  getRawStability,
  getTimeThresholdForPhase,
  getTimeWarpMaxForPhase,
  getTotalNucleons,
  getTuningAllocated,
  getTuningAvailable,
  getTuningTotalPoints,
  getWeakConversionCost,
  grantResonanceBurst,
  isPhase1Stage,
  isTuningUnlocked,
  isWeakConversionUnlocked,
  preparePhase1State,
  activatePhase1State,
  runPhase1Automations,
  tryAssembleNucleon,
  tryConvertNucleon,
  type Phase1Progress,
} from './phase1'
import type { GameState, Phase1AutomationId } from './types'

export const MAX_TICK_SECONDS = 1

export type UpgradeId = 'gravity' | 'curvature' | 'strongForce' | 'inflation'

export type Phase1SupportId =
  | 'heatBath'
  | 'vacuum'
  | 'timeWarp'
  | 'higgs'
  | 'electromagnetic'
  | 'gluonField'
  | 'fluxTube'
  | 'assembly'
  | 'bindingRecovery'
  | 'stabilizer'

export class GameEngine {
  readonly config: GameConfig
  state: GameState
  private speedMultiplier = 1

  constructor(config: GameConfig, state?: GameState) {
    const configErrors = validateConfig(config)
    if (configErrors.length > 0) {
      throw new Error(`游戏配置无效：${configErrors.join('；')}`)
    }
    this.config = config
    this.state = state ?? createInitialState(config)
    // 传入的旧状态若停在 complete，同样立即衔接 1A。
    if (this.state.phase === 'complete') this.enterPhase1()
  }

  loadState(state: GameState): void {
    this.state = state
    // 第1阶段必然发生在第0阶段之后：修复旧存档可能丢失的引力解锁标记。
    if (isPhase1Stage(this.state.phase) || this.state.phase === 'complete1') {
      this.state.gravityUnlocked = true
    }
    // 兼容旧存档：complete 只是过渡态，载入时立即衔接 1A，避免停在结算界面。
    if (this.state.phase === 'complete') this.enterPhase1()
  }

  reset(): void {
    this.state = createInitialState(this.config)
  }

  getSpeedMultiplier(): number {
    return this.speedMultiplier
  }

  setSpeedMultiplier(multiplier: number): void {
    if (!Number.isFinite(multiplier) || multiplier <= 0) return
    this.speedMultiplier = Math.min(multiplier, 1000)
  }

  getTimeFlow(): Decimal {
    return getTimeFlow(this.state, this.config)
  }

  getEnergyProduction(): Decimal {
    if (this.isPhase1Active()) return getPhase1EnergyProduction(this.state, this.config)
    return getEnergyProduction(this.state, this.config)
  }

  getParticleAutoProductionRate(): Decimal {
    return getParticleAutoProductionRate(this.state, this.config)
  }

  getDarkMatterMultiplier(): Decimal {
    return getDarkMatterMultiplier(this.state, this.config)
  }

  getUniverseTimeSeconds(): Decimal {
    return getUniverseTimeSeconds(this.state)
  }

  getCosmicScale(): Decimal {
    return getCosmicScale(this.state, this.config)
  }

  getReheatProgress(): number {
    return getReheatProgressNumber(this.state)
  }

  getUnlockedParticleCount(): number {
    return getUnlockedParticleCount(this.state, this.config)
  }

  getCompletedGroupCount(): number {
    return getCompletedGroupCount(this.state, this.config)
  }

  getCurrentGroup() {
    return getCurrentGroup(this.state, this.config)
  }

  getStringModesRemaining(): number {
    return getStringModesRemaining(this.state, this.config)
  }

  getStringModeCost(): Decimal {
    return getStringModeCost(this.state, this.config)
  }

  getTotalParticleCount(): Decimal {
    return getTotalParticleCount(this.state, this.config)
  }

  getPhaseProgress(): PhaseProgress {
    return getPhaseProgress(this.state, this.config)
  }

  getCurvatureCost(): Decimal {
    return getCurvatureCost(this.state, this.config)
  }

  getParticleCost(particleId: ParticleId): Decimal {
    const particle = this.config.particles.find((item) => item.id === particleId)
    return particle ? getParticleUnlockCost(this.config, particle) : dZero()
  }

  getParticleUnlockState(particleId: ParticleId) {
    return getParticleUnlockState(this.state, this.config, particleId)
  }

  getUpgradeLevel(id: string): number {
    switch (id) {
      case 'gravity':
        return this.state.gravityUnlocked ? 1 : 0
      case 'curvature':
        return this.state.compressionLevel
      case 'strongForce':
        // 强核力在 0B 购买后即永久生效；进入第1阶段后不应回退为未解锁。
        return this.state.phase === '0A' || this.state.phase === '0B' ? 0 : 1
      case 'inflation':
        return this.state.inflationLevel
      default:
        return 0
    }
  }

  getUpgradeCost(id: string): Decimal | null {
    switch (id) {
      case 'gravity':
        return D(this.config.phase0.gravityCost)
      case 'curvature':
        return this.getCurvatureCost()
      case 'strongForce':
        return D(this.config.phase0.strongForceCost)
      case 'inflation':
        return D(this.config.phase0.inflationCost)
      default:
        return null
    }
  }

  isUpgradeUnlocked(id: string): boolean {
    // 解锁按“条件/已完成”判断，一旦达成便跨阶段保留，避免进入新阶段后回退为未解锁。
    switch (id) {
      case 'gravity':
        return this.state.gravityUnlocked || this.state.phase === '0A'
      case 'curvature':
        return (
          this.state.compressionLevel > 0 ||
          (this.state.phase === '0B' && this.state.gravityUnlocked)
        )
      case 'strongForce':
        return (
          this.getUpgradeLevel('strongForce') > 0 ||
          this.state.compressionLevel >= this.config.phase0.strongForceRequiredCurvature
        )
      case 'inflation':
        return (
          this.state.inflationLevel > 0 || this.state.phase === '0C'
        )
      default:
        return false
    }
  }

  isUpgradeMaxed(id: string): boolean {
    switch (id) {
      case 'gravity':
        return this.state.gravityUnlocked
      case 'curvature':
        return this.state.compressionLevel >= this.config.phase0.curvatureMaxLevel
      case 'strongForce':
        return this.getUpgradeLevel('strongForce') >= 1
      case 'electroweak':
        return this.state.phase1.electroweakUnlocked
      case 'inflation':
        return this.state.inflationLevel >= this.config.phase0.inflationMaxLevel
      default:
        return true
    }
  }

  canBuyUpgrade(id: string): boolean {
    switch (id) {
      case 'gravity':
        return this.canBuyGravity()
      case 'curvature':
        return this.canBuyCurvature()
      case 'strongForce':
        return this.canBuyStrongForce()
      case 'electroweak':
        return this.canBuyElectroweakTransition()
      case 'inflation':
        return this.canBuyInflation()
      default:
        return false
    }
  }

  buyUpgrade(id: string): boolean {
    switch (id) {
      case 'gravity':
        return this.buyGravity()
      case 'curvature':
        return this.buyCurvature()
      case 'strongForce':
        return this.buyStrongForce()
      case 'electroweak':
        return this.buyElectroweakTransition()
      case 'inflation':
        return this.buyInflation()
      default:
        return false
    }
  }

  canBuyGravity(): boolean {
    return (
      this.state.phase === '0A' &&
      !this.state.gravityUnlocked &&
      this.state.energy.gte(this.config.phase0.gravityCost)
    )
  }

  buyGravity(): boolean {
    if (!this.canBuyGravity()) return false
    this.state.energy = this.state.energy.sub(this.config.phase0.gravityCost)
    this.state.gravityUnlocked = true
    return true
  }

  canStartExpansion(): boolean {
    return (
      this.state.phase === '0A' &&
      this.state.gravityUnlocked &&
      this.state.energy.gte(this.config.phase0.expansionCost)
    )
  }

  startExpansion(): boolean {
    if (!this.canStartExpansion()) return false
    this.state.energy = this.state.energy.sub(this.config.phase0.expansionCost)
    this.state.phase = '0B'
    return true
  }

  canBuyCurvature(): boolean {
    return (
      this.state.phase === '0B' &&
      this.state.gravityUnlocked &&
      this.state.compressionLevel < this.config.phase0.curvatureMaxLevel &&
      this.state.energy.gte(this.getCurvatureCost())
    )
  }

  buyCurvature(): boolean {
    if (!this.canBuyCurvature()) return false
    this.state.energy = this.state.energy.sub(this.getCurvatureCost())
    this.state.compressionLevel += 1
    return true
  }

  canBuyStrongForce(): boolean {
    return (
      this.state.phase === '0B' &&
      this.state.compressionLevel >= this.config.phase0.strongForceRequiredCurvature &&
      this.state.energy.gte(this.config.phase0.strongForceCost)
    )
  }

  buyStrongForce(): boolean {
    if (!this.canBuyStrongForce()) return false
    this.state.energy = this.state.energy.sub(this.config.phase0.strongForceCost)
    this.state.phase = '0C'
    this.state.reheatProgress = dZero()
    return true
  }

  canBuyInflation(): boolean {
    return (
      this.state.phase === '0C' &&
      this.state.inflationLevel < this.config.phase0.inflationMaxLevel &&
      this.state.energy.gte(this.config.phase0.inflationCost)
    )
  }

  buyInflation(): boolean {
    if (!this.canBuyInflation()) return false
    this.state.energy = this.state.energy.sub(this.config.phase0.inflationCost)
    this.state.inflationLevel += 1
    return true
  }

  canCondenseStringMode(): boolean {
    return (
      (this.state.phase === '0C' || this.state.phase === '0D') &&
      this.getStringModesRemaining() > 0 &&
      this.state.energy.gte(this.getStringModeCost())
    )
  }

  condenseStringMode(): boolean {
    if (!this.canCondenseStringMode()) return false
    this.state.energy = this.state.energy.sub(this.getStringModeCost())
    this.state.stringModes += 1
    return true
  }

  canUnlockParticle(particleId: ParticleId): boolean {
    return this.getParticleUnlockState(particleId).canUnlock
  }

  unlockParticle(particleId: ParticleId): boolean {
    const availability = this.getParticleUnlockState(particleId)
    if (!availability.canUnlock) return false

    const particle = this.config.particles.find((item) => item.id === particleId)
    if (!particle) return false

    this.state.energy = this.state.energy.sub(availability.cost)
    this.state.stringModes -= 1
    this.state.unlockedParticles[particleId] = true
    // 首次解锁只开放自动产生，不直接赠送粒子；库存从 0 开始累积
    this.recordGroupCompletion(particle.group)
    this.checkPhase0Completion()
    return true
  }

  // —— 第1阶段 ——

  isPhase1Active(): boolean {
    return isPhase1Stage(this.state.phase) || this.state.phase === 'complete1'
  }

  canEnterPhase1(): boolean {
    return this.state.phase === 'complete'
  }

  /** 0D 结算后自动进入第1阶段；保留 18 种粒子库存与能量。 */
  enterPhase1(): boolean {
    if (!this.canEnterPhase1()) return false
    activatePhase1State(this.state, this.config)
    return true
  }

  getPhase1TimeFlowK(): number {
    return getPhase1TimeFlowK(this.state, this.config)
  }

  getPhase1EnergyProduction(): Decimal {
    return getPhase1EnergyProduction(this.state, this.config)
  }

  getPhase1ParticleRate(particleId: ParticleId): Decimal {
    return getPhase1ParticleRate(this.state, this.config, particleId)
  }

  getPhase1LineRate(id: ExciterId): Decimal {
    return getPhase1LineRate(this.state, this.config, id)
  }

  getPhase1GluonRate(): Decimal {
    return getPhase1GluonRate(this.state, this.config)
  }

  getPhase1HeavyRate(): Decimal {
    return getPhase1HeavyRate(this.state, this.config)
  }

  getPhase1N(): Decimal {
    return this.state.phase1.n
  }

  getPhase1ResonanceCount(): number {
    return countActivatedResonances(this.state)
  }

  getPhase1RefinementCount(): number {
    return countRefinements(this.state)
  }

  getPhase1HeatBalanceRatio(): number {
    return getHeatBalanceRatio(this.state)
  }

  getPhase1HeatBalanceMultiplier(): number {
    return getHeatBalanceMultiplier(this.state)
  }

  getConfinement(): number {
    return getConfinement(this.state, this.config)
  }

  getTotalNucleons(): Decimal {
    return getTotalNucleons(this.state)
  }

  getRawStability(): number {
    return getRawStability(this.state)
  }

  getEffectiveStability(): number {
    return getEffectiveStability(this.state, this.config)
  }

  getAssemblySpeed(): Decimal {
    return getAssemblySpeed(this.state, this.config)
  }

  getNucleonEnergyCost(): Decimal {
    return getNucleonEnergyCost(this.state, this.config)
  }

  getBindingRefundRate(): number {
    return getBindingRefundRate(this.state, this.config)
  }

  getWeakConversionCost(): Decimal {
    return getWeakConversionCost(this.state, this.config)
  }

  isWeakForceUnlocked(): boolean {
    return isWeakConversionUnlocked(this.state)
  }

  isElectroweakUnlocked(): boolean {
    return this.state.phase1.electroweakUnlocked
  }

  /** 电弱相变：1B 起可购买的一次性升级，购买后同时解锁弱核力与电磁力。 */
  canBuyElectroweakTransition(): boolean {
    if (!this.isPhase1Active()) return false
    if (this.state.phase === '1A' || this.state.phase === 'complete1') return false
    if (this.state.phase1.electroweakUnlocked) return false
    return this.state.energy.gte(D(this.config.phase1.electroweakCost))
  }

  buyElectroweakTransition(): boolean {
    if (!this.canBuyElectroweakTransition()) return false
    this.state.energy = this.state.energy.sub(
      D(this.config.phase1.electroweakCost),
    )
    this.state.phase1.electroweakUnlocked = true
    return true
  }

  getTuningTotalPoints(): number {
    return getTuningTotalPoints(this.state, this.config)
  }

  getTuningAllocated(): number {
    return getTuningAllocated(this.state)
  }

  getTuningAvailable(): number {
    return getTuningAvailable(this.state, this.config)
  }

  isTuningUnlocked(): boolean {
    return isTuningUnlocked(this.state)
  }

  getPhase1Progress(): Phase1Progress {
    return getPhase1Progress(this.state, this.config)
  }

  getTimeThresholdForPhase(phase: Phase = this.state.phase): number | null {
    return getTimeThresholdForPhase(phase, this.config)
  }

  isTimeThresholdReached(phase: Phase = this.state.phase): boolean {
    const threshold = this.getTimeThresholdForPhase(phase)
    return threshold !== null && this.state.phase1.logTime.gte(threshold)
  }

  getPhase1ExciterCost(id: ExciterId): Decimal {
    const level = this.state.phase1.exciters[id] ?? 0
    return D(this.config.phase1.exciterBaseCost).mul(
      pow(this.config.phase1.exciterCostGrowth, level),
    )
  }

  canBuyPhase1Exciter(id: ExciterId): boolean {
    if (!this.isPhase1Active()) return false
    if (this.state.phase === 'complete1') return false
    if (this.state.phase1.exciters[id] < 1) return false
    return this.state.energy.gte(this.getPhase1ExciterCost(id))
  }

  buyPhase1Exciter(id: ExciterId): boolean {
    if (!this.canBuyPhase1Exciter(id)) return false
    this.state.energy = this.state.energy.sub(this.getPhase1ExciterCost(id))
    this.state.phase1.exciters[id] += 1
    return true
  }

  private phase1SupportBase(id: Phase1SupportId): { base: string; growth: number; max: number } {
    const p1 = this.config.phase1
    switch (id) {
      case 'heatBath':
        return { base: p1.heatBathBaseCost, growth: p1.heatBathCostGrowth, max: p1.heatBathMaxLevel }
      case 'vacuum':
        return { base: p1.vacuumBaseCost, growth: p1.vacuumCostGrowth, max: p1.vacuumMaxLevel }
      case 'timeWarp':
        return { base: p1.timeWarpBaseCost, growth: p1.timeWarpCostGrowth, max: p1.timeWarpMaxLevel }
      case 'higgs':
        return { base: p1.higgsBaseCost, growth: p1.higgsCostGrowth, max: p1.higgsMaxLevel }
      case 'electromagnetic':
        return {
          base: p1.electromagneticBaseCost,
          growth: p1.electromagneticCostGrowth,
          max: p1.electromagneticMaxLevel,
        }
      case 'gluonField':
        return { base: p1.gluonFieldBaseCost, growth: p1.gluonFieldCostGrowth, max: p1.gluonFieldMaxLevel }
      case 'fluxTube':
        return { base: p1.fluxTubeBaseCost, growth: p1.fluxTubeCostGrowth, max: p1.fluxTubeMaxLevel }
      case 'assembly':
        return { base: p1.assemblyBaseCost, growth: p1.assemblyCostGrowth, max: p1.assemblyMaxLevel }
      case 'bindingRecovery':
        return { base: p1.bindingBaseCost, growth: p1.bindingCostGrowth, max: p1.bindingMaxLevel }
      case 'stabilizer':
        return {
          base: p1.stabilizerBaseCost,
          growth: p1.stabilizerCostGrowth,
          max: p1.stabilizerMaxLevel,
        }
    }
  }

  phase1SupportLevel(id: Phase1SupportId): number {
    switch (id) {
      case 'heatBath':
        return this.state.phase1.heatBathLevel
      case 'vacuum':
        return this.state.phase1.vacuumLevel
      case 'timeWarp':
        return this.state.phase1.timeWarpLevel
      case 'higgs':
        return this.state.phase1.higgsLevel
      case 'electromagnetic':
        return this.state.phase1.electromagneticLevel
      case 'gluonField':
        return this.state.phase1.gluonFieldLevel
      case 'fluxTube':
        return this.state.phase1.fluxTubeLevel
      case 'assembly':
        return this.state.phase1.assemblyLevel
      case 'bindingRecovery':
        return this.state.phase1.bindingRecoveryLevel
      case 'stabilizer':
        return this.state.phase1.stabilizerLevel
    }
  }

  phase1SupportMax(id: Phase1SupportId): number {
    if (id === 'timeWarp') {
      return getTimeWarpMaxForPhase(this.state, this.config)
    }
    return this.phase1SupportBase(id).max
  }

  getPhase1SupportCost(id: Phase1SupportId): Decimal {
    const { base, growth } = this.phase1SupportBase(id)
    return D(base).mul(pow(growth, this.phase1SupportLevel(id)))
  }

  isPhase1SupportUnlocked(id: Phase1SupportId): boolean {
    if (!this.isPhase1Active()) return false
    const phase = this.state.phase
    if (id === 'stabilizer') return phase === '1D' || phase === 'complete1'
    if (
      id === 'gluonField' ||
      id === 'fluxTube' ||
      id === 'assembly' ||
      id === 'bindingRecovery'
    ) {
      return phase === '1C' || phase === '1D' || phase === 'complete1'
    }
    if (id === 'electromagnetic') {
      return (
        this.state.phase1.electroweakUnlocked &&
        (phase === '1B' || phase === '1C' || phase === '1D' || phase === 'complete1')
      )
    }
    if (id === 'higgs') {
      return phase === '1B' || phase === '1C' || phase === '1D' || phase === 'complete1'
    }
    return phase === '1A' || phase === '1B' || phase === '1C' || phase === '1D' || phase === 'complete1'
  }

  isPhase1SupportMaxed(id: Phase1SupportId): boolean {
    return this.phase1SupportLevel(id) >= this.phase1SupportMax(id)
  }

  canBuyPhase1Support(id: Phase1SupportId): boolean {
    if (!this.isPhase1SupportUnlocked(id)) return false
    if (this.state.phase === 'complete1') return false
    if (this.isPhase1SupportMaxed(id)) return false
    if (this.state.energy.lt(this.getPhase1SupportCost(id))) return false

    const level = this.phase1SupportLevel(id)
    if (id === 'heatBath' || id === 'vacuum') {
      if (level >= 5 && this.state.phase1.n.lt('100000')) return false
    }
    if (id === 'timeWarp') {
      const max = getTimeWarpMaxForPhase(this.state, this.config)
      if (level >= max) return false
    }
    if (id === 'fluxTube') {
      const nextLevel = level + 1
      if (
        nextLevel >= this.config.phase1.fluxTubeGateLevel &&
        (this.state.phase1.n.lt(this.config.phase1.fluxTubeGateN) ||
          getTotalNucleons(this.state).lt(this.config.phase1.fluxTubeGateNucleons))
      ) {
        return false
      }
    }
    return true
  }

  buyPhase1Support(id: Phase1SupportId): boolean {
    if (!this.canBuyPhase1Support(id)) return false
    this.state.energy = this.state.energy.sub(this.getPhase1SupportCost(id))
    switch (id) {
      case 'heatBath':
        this.state.phase1.heatBathLevel += 1
        break
      case 'vacuum':
        this.state.phase1.vacuumLevel += 1
        break
      case 'timeWarp':
        this.state.phase1.timeWarpLevel += 1
        break
      case 'higgs':
        this.state.phase1.higgsLevel += 1
        break
      case 'electromagnetic':
        this.state.phase1.electromagneticLevel += 1
        break
      case 'gluonField':
        this.state.phase1.gluonFieldLevel += 1
        break
      case 'fluxTube':
        this.state.phase1.fluxTubeLevel += 1
        break
      case 'assembly':
        this.state.phase1.assemblyLevel += 1
        break
      case 'bindingRecovery':
        this.state.phase1.bindingRecoveryLevel += 1
        break
      case 'stabilizer':
        this.state.phase1.stabilizerLevel += 1
        break
    }
    return true
  }

  getResonanceActivationCost(id: ResonanceId): Decimal {
    return D(this.config.phase1.resonanceBaseCost[id])
  }

  getResonanceRefineCost(id: ResonanceId): Decimal {
    const level = this.state.phase1.resonances[id] ?? 0
    if (level < 1) return this.getResonanceActivationCost(id)
    return D(this.config.phase1.resonanceBaseCost[id])
      .mul(this.config.phase1.resonanceRefineCostMultiplier)
      .mul(pow(this.config.phase1.resonanceRefineCostGrowth, level - 1))
  }

  canActivateResonance(id: ResonanceId): boolean {
    if (!this.isPhase1Active() || this.state.phase === 'complete1') return false
    if (this.state.phase === '1A') return false
    if ((this.state.phase1.resonances[id] ?? 0) >= 1) return false
    return this.state.energy.gte(this.getResonanceActivationCost(id))
  }

  activateResonance(id: ResonanceId): boolean {
    if (!this.canActivateResonance(id)) return false
    this.state.energy = this.state.energy.sub(this.getResonanceActivationCost(id))
    this.state.phase1.resonances[id] = 1
    grantResonanceBurst(this.state, this.config, id)
    return true
  }

  canRefineResonance(id: ResonanceId): boolean {
    if (!this.isPhase1Active() || this.state.phase === 'complete1') return false
    if (this.state.phase === '1A') return false
    const level = this.state.phase1.resonances[id] ?? 0
    if (level < 1 || level >= 1 + this.config.phase1.resonanceMaxRefine) return false
    return this.state.energy.gte(this.getResonanceRefineCost(id))
  }

  refineResonance(id: ResonanceId): boolean {
    if (!this.canRefineResonance(id)) return false
    this.state.energy = this.state.energy.sub(this.getResonanceRefineCost(id))
    this.state.phase1.resonances[id] = (this.state.phase1.resonances[id] ?? 0) + 1
    return true
  }

  getVacuumCoolingCost(): Decimal {
    return getPhase1EnergyProduction(this.state, this.config).mul(
      this.config.phase1.vacuumCoolingEnergySeconds,
    )
  }

  canVacuumCool(): boolean {
    if (this.state.phase !== '1A') return false
    const p = this.state.phase1
    if (p.vacuumCoolingUsed >= this.config.phase1.vacuumCoolingMaxOrders) return false
    if (p.vacuumCoolingCooldown > 0) return false
    return this.state.energy.gte(this.getVacuumCoolingCost())
  }

  vacuumCool(): boolean {
    if (!this.canVacuumCool()) return false
    const p = this.state.phase1
    const p1 = this.config.phase1
    const cost = this.getVacuumCoolingCost()
    this.state.energy = this.state.energy.sub(cost)

    const nextUsed = Math.min(
      p1.vacuumCoolingMaxOrders,
      p.vacuumCoolingUsed + p1.vacuumCoolingPerClick,
    )
    const gain = Math.max(0, nextUsed - p.vacuumCoolingUsed)
    p.vacuumCoolingUsed = nextUsed
    p.logTime = p.logTime.add(D(gain))
    p.vacuumCoolingCooldown = p1.vacuumCoolingCooldown
    checkPhase1Transition(this.state, this.config)
    return true
  }

  getPreheatTotalCost(id: ResonanceId): Decimal {
    return getPreheatTotalCost(this.config, id)
  }

  getPreheatStepCost(id: ResonanceId, stepIndex = 0): Decimal {
    return getPreheatStepCost(this.config, id, stepIndex)
  }

  canSelectPreheatTarget(id: ResonanceId): boolean {
    if (this.state.phase !== '1A') return false
    if (!RESONANCE_IDS.includes(id)) return false
    const p = this.state.phase1
    if (p.n.lt(this.config.phase1.preheatUnlockN)) return false
    return p.preheatProgress <= 0
  }

  selectPreheatTarget(id: ResonanceId): boolean {
    if (!this.canSelectPreheatTarget(id)) return false
    this.state.phase1.preheatTarget = id
    return true
  }

  canInjectPreheat(): boolean {
    if (this.state.phase !== '1A') return false
    const p = this.state.phase1
    if (!p.preheatTarget) return false
    if (p.n.lt(this.config.phase1.preheatUnlockN)) return false
    if (p.preheatProgress >= 1) return false
    if (p.preheatCooldown > 0) return false
    return this.state.energy.gte(
      this.getPreheatStepCost(
        p.preheatTarget,
        Math.round(p.preheatProgress * this.config.phase1.preheatSteps),
      ),
    )
  }

  injectPreheat(): boolean {
    if (!this.canInjectPreheat()) return false
    const p = this.state.phase1
    const target = p.preheatTarget
    if (!target) return false

    const steps = this.config.phase1.preheatSteps
    const stepIndex = Math.min(
      steps - 1,
      Math.round(p.preheatProgress * steps),
    )
    this.state.energy = this.state.energy.sub(
      this.getPreheatStepCost(target, stepIndex),
    )
    const done = Math.min(steps, stepIndex + 1)
    p.preheatProgress = done / steps
    p.preheatCooldown = done >= steps ? 0 : this.config.phase1.preheatCooldown
    return true
  }

  assembleNucleon(kind: 'proton' | 'neutron'): boolean {
    return tryAssembleNucleon(this.state, this.config, kind)
  }

  canAssembleNucleon(kind: 'proton' | 'neutron'): boolean {
    if (
      this.state.phase !== '1C' &&
      this.state.phase !== '1D' &&
      this.state.phase !== 'complete1'
    ) {
      return false
    }
    if (this.state.energy.lt(getNucleonEnergyCost(this.state, this.config))) return false
    const upCost = kind === 'proton' ? 2 : 1
    const downCost = kind === 'proton' ? 1 : 2
    const up = this.state.particles.up ?? dZero()
    const down = this.state.particles.down ?? dZero()
    const gluon = this.state.particles.gluon ?? dZero()
    return up.gte(upCost) && down.gte(downCost) && gluon.gte(1)
  }

  convertNucleon(from: 'proton' | 'neutron'): boolean {
    return tryConvertNucleon(this.state, this.config, from)
  }

  canConvertNucleon(from: 'proton' | 'neutron'): boolean {
    if (!isWeakConversionUnlocked(this.state)) return false
    if (this.state.phase === '1A' || this.state.phase === '1B') return false
    const p = this.state.phase1
    if (from === 'proton' && p.protons.lt(1)) return false
    if (from === 'neutron' && p.neutrons.lt(1)) return false
    return this.state.energy.gte(getWeakConversionCost(this.state, this.config))
  }

  canBuyRatioController(): boolean {
    if (this.state.phase !== '1D' && this.state.phase !== 'complete1') return false
    if (this.state.phase1.ratioControllerUnlocked) return false
    if (getTotalNucleons(this.state).lt('1000')) return false
    return this.state.energy.gte(this.config.phase1.ratioControllerCost)
  }

  buyRatioController(): boolean {
    if (!this.canBuyRatioController()) return false
    this.state.energy = this.state.energy.sub(this.config.phase1.ratioControllerCost)
    this.state.phase1.ratioControllerUnlocked = true
    this.state.phase1.ratioControllerEnabled = true
    return true
  }

  setRatioController(enabled: boolean): void {
    if (!this.state.phase1.ratioControllerUnlocked) return
    this.state.phase1.ratioControllerEnabled = enabled
  }

  canAllocateTuning(id: TuningId): boolean {
    if (!isTuningUnlocked(this.state)) return false
    if ((this.state.phase1.tuning[id] ?? 0) >= this.config.phase1.tuningMaxPerMode) return false
    return getTuningAvailable(this.state, this.config) > 0
  }

  allocateTuning(id: TuningId): boolean {
    if (!this.canAllocateTuning(id)) return false
    this.state.phase1.tuning[id] = (this.state.phase1.tuning[id] ?? 0) + 1
    return true
  }

  canResetTuning(): boolean {
    if (!isTuningUnlocked(this.state)) return false
    if (getTuningAllocated(this.state) <= 0) return false
    return this.state.energy.gte(this.config.phase1.tuningResetCost)
  }

  resetTuning(): boolean {
    if (!this.canResetTuning()) return false
    this.state.energy = this.state.energy.sub(this.config.phase1.tuningResetCost)
    for (const id of TUNING_IDS) this.state.phase1.tuning[id] = 0
    return true
  }

  setPhase1Automation(id: Phase1AutomationId, enabled: boolean): void {
    if (!this.isPhase1Active()) return
    if (!(id in this.state.phase1.automation)) return
    if (enabled && !this.isPhase1AutomationUnlocked(id)) return
    this.state.phase1.automation[id] = enabled
  }

  getPhase1Automation(id: Phase1AutomationId): boolean {
    return this.state.phase1.automation[id] === true
  }

  isPhase1AutomationUnlocked(id: Phase1AutomationId): boolean {
    if (!this.isPhase1Active()) return false
    const phase = this.state.phase
    const notComplete = phase !== 'complete1'
    const in1BOrLater =
      phase === '1B' || phase === '1C' || phase === '1D' || phase === 'complete1'
    const in1COrLater =
      phase === '1C' || phase === '1D' || phase === 'complete1'
    switch (id) {
      case 'exciterUp':
      case 'exciterDown':
      case 'exciterElectron':
      case 'exciterPhoton':
        return (
          notComplete &&
          this.state.phase1.n.gte(this.config.phase1.autoExciterN)
        )
      case 'heatBath':
      case 'vacuum':
        return (
          notComplete &&
          this.state.phase1.n.gte(this.config.phase1.autoSupportN)
        )
      case 'resonanceActivate':
        return in1BOrLater
      case 'resonanceRefine':
        return (
          in1BOrLater &&
          this.state.phase1.n.gte(this.config.phase1.autoRefineN)
        )
      case 'higgs':
        return (
          in1BOrLater &&
          this.state.phase1.n.gte(this.config.phase1.autoHiggsN)
        )
      case 'gluonField':
      case 'fluxTube':
      case 'assembly':
      case 'bindingRecovery':
        return (
          in1COrLater &&
          getTotalNucleons(this.state).gte(this.config.phase1.auto1CUnlockNucleons)
        )
      case 'stabilizer':
        return phase === '1D' || phase === 'complete1'
      case 'assembleProton':
      case 'assembleNeutron':
        return in1COrLater
    }
  }

  /** 供自动化与界面复用：返回当前可购买的最低价格共振。 */
  getCheapestActivatableResonance(): ResonanceId | null {
    let best: ResonanceId | null = null
    let bestCost: Decimal | null = null
    for (const id of RESONANCE_IDS) {
      if ((this.state.phase1.resonances[id] ?? 0) >= 1) continue
      const cost = this.getResonanceActivationCost(id)
      if (this.state.energy.lt(cost)) continue
      if (!bestCost || cost.lt(bestCost)) {
        best = id
        bestCost = cost
      }
    }
    return best
  }

  getCheapestRefinableResonance(): ResonanceId | null {
    let best: ResonanceId | null = null
    let bestCost: Decimal | null = null
    for (const id of RESONANCE_IDS) {
      const level = this.state.phase1.resonances[id] ?? 0
      if (level < 1 || level >= 1 + this.config.phase1.resonanceMaxRefine) continue
      const cost = this.getResonanceRefineCost(id)
      if (this.state.energy.lt(cost)) continue
      if (!bestCost || cost.lt(bestCost)) {
        best = id
        bestCost = cost
      }
    }
    return best
  }

  private runPhase1AutomationTick(dtSeconds: number): void {
    runPhase1Automations(this.state, this.config, dtSeconds, {
      buyExciter: (id) => this.buyPhase1Exciter(id),
      buySupport: (id) => this.buyPhase1Support(id as Phase1SupportId),
      buyResonance: (id) => this.activateResonance(id),
      refineResonance: (id) => this.refineResonance(id),
      buyHiggs: () => this.buyPhase1Support('higgs'),
    })
  }

  tick(dtSeconds: number): void {
    if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return
    this.advance(Math.min(dtSeconds, MAX_TICK_SECONDS) * this.speedMultiplier)
  }

  simulate(totalSeconds: number, stepSeconds = 0.1): void {
    if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return
    const boundedStep = Math.max(stepSeconds, totalSeconds / 1_000_000, 0.001)
    let remaining = totalSeconds
    while (remaining > 0) {
      const step = Math.min(boundedStep, remaining)
      this.advance(step)
      remaining -= step
    }
  }

  injectResource(resourceId: string, amount: DecimalSource): boolean {
    const value = D(amount)
    if (!value.isFinite() || value.lte(0)) return false

    if (resourceId === 'energy') {
      this.state.energy = add(this.state.energy, value)
      return true
    }
    if (resourceId === 'stringModes') {
      const remaining = this.getStringModesRemaining()
      if (remaining <= 0) return false
      const injected = Math.min(remaining, Math.floor(value.toNumber()))
      if (injected <= 0) return false
      this.state.stringModes += injected
      return true
    }
    if (resourceId === 'protons') {
      this.state.phase1.protons = add(this.state.phase1.protons, value)
      return true
    }
    if (resourceId === 'neutrons') {
      this.state.phase1.neutrons = add(this.state.phase1.neutrons, value)
      return true
    }
    if (resourceId === 'n') {
      this.state.phase1.n = add(this.state.phase1.n, value)
      return true
    }
    if (this.config.particles.some((particle) => particle.id === resourceId)) {
      const particleId = resourceId as ParticleId
      this.state.particles[particleId] = add(
        this.state.particles[particleId] ?? dZero(),
        value,
      )
      return true
    }
    return false
  }

  /** 开发者通道：直接跳到指定子阶段，并补齐该阶段必需的状态 */
  setPhase(phase: Phase): boolean {
    if (!this.config.phases.some((item) => item.phase === phase)) return false
    if (phase === '1A' || phase === '1B' || phase === '1C' || phase === '1D' || phase === 'complete1') {
      return this.devSetPhase1(phase)
    }
    this.state.phase = phase

    if (phase === '0A') {
      this.state.gravityUnlocked = false
      this.state.compressionLevel = 0
      this.state.inflationLevel = 0
      this.state.reheatProgress = dZero()
      this.state.universeTime = D(UNIVERSE_TIME_SECONDS.planck)
      return true
    }

    this.state.gravityUnlocked = true
    if (phase === '0B') {
      this.state.universeTime = D(UNIVERSE_TIME_SECONDS.expansion)
      return true
    }

    this.state.compressionLevel = this.config.phase0.curvatureMaxLevel
    if (phase === '0C') {
      this.state.inflationLevel = 0
      this.state.reheatProgress = dZero()
      this.state.universeTime = D(UNIVERSE_TIME_SECONDS.strongForce)
      return true
    }

    this.state.inflationLevel = this.config.phase0.inflationMaxLevel
    this.state.reheatProgress = D(1)
    this.state.universeTime = D(UNIVERSE_TIME_SECONDS.reheat)
    if (phase === '0D') return true

    // complete: 补齐全部粒子，避免结算界面显示未完成状态
    this.unlockAllParticles()
    const batch = D(this.config.phase0.particleCompletionBatch)
    for (const particle of this.config.particles) {
      this.state.unlockedParticles[particle.id] = true
      this.state.particles[particle.id] = max(
        this.state.particles[particle.id] ?? dZero(),
        batch,
      )
    }
    if (this.state.stats.phase0CompletedAtSeconds === null) {
      this.state.stats.phase0CompletedAtSeconds = this.state.stats.playTimeSeconds
    }
    return true
  }

  /** 开发者通道：跳到第1阶段子阶段，补齐共振、调律与核子等前置状态。 */
  private devSetPhase1(phase: '1A' | '1B' | '1C' | '1D' | 'complete1'): boolean {
    // 进入第1阶段意味着第0阶段已完成：补齐引力与暴胀前置，避免理论页回退为未解锁。
    this.state.gravityUnlocked = true
    this.state.compressionLevel = Math.max(
      this.state.compressionLevel,
      this.config.phase0.curvatureMaxLevel,
    )
    this.state.inflationLevel = Math.max(
      this.state.inflationLevel,
      this.config.phase0.inflationMaxLevel,
    )
    this.state.reheatProgress = D(1)
    this.unlockAllParticles()
    preparePhase1State(this.state)
    this.state.phase = phase
    this.state.energy = this.state.energy.max('1e18')
    const p = this.state.phase1
    p.n = p.n.max(this.config.phase1.goal1AN)
    p.electroweakUnlocked = phase !== '1A'

    if (phase === '1A') {
      p.logTime = D(-32)
      return true
    }

    p.logTime = D(this.config.phase1.timeThreshold['1B'])
    if (phase === '1B') return true

    for (const id of RESONANCE_IDS) p.resonances[id] = 1
    let refinements = this.config.phase1.goal1BRefines
    for (const id of RESONANCE_IDS) {
      while (refinements > 0 && p.resonances[id] < 1 + this.config.phase1.resonanceMaxRefine) {
        p.resonances[id] += 1
        refinements -= 1
      }
    }
    p.gluonFieldLevel = 8
    p.fluxTubeLevel = 5
    p.assemblyLevel = 5
    p.bindingRecoveryLevel = 4

    if (phase === '1C') {
      p.logTime = D(this.config.phase1.timeThreshold['1C'])
      this.devAllocateTuning(10)
      return true
    }

    p.logTime = D(this.config.phase1.timeThreshold['1D'])
    p.stabilizerLevel = 8
    p.protons = D(500)
    p.neutrons = D(500)
    p.nucleonsAssembled1C = D(1000)
    this.devAllocateTuning(phase === 'complete1' ? 30 : 10)

    if (phase === 'complete1') {
      p.protons = D(1000)
      p.neutrons = D(1000)
      if (this.state.stats.phase1CompletedAtSeconds === null) {
        this.state.stats.phase1CompletedAtSeconds = this.state.stats.playTimeSeconds
      }
    }
    return true
  }

  private devAllocateTuning(points: number): void {
    let remaining = points
    for (const id of TUNING_IDS) {
      if (remaining <= 0) break
      const assign = Math.min(
        this.config.phase1.tuningMaxPerMode,
        remaining,
      )
      this.state.phase1.tuning[id] = assign
      remaining -= assign
    }
  }

  /** 开发者通道：解锁全部粒子并补足 1 批 */
  unlockAllParticles(): void {
    const batch = D(this.config.phase0.particleUnlockBatch)
    for (const particle of this.config.particles) {
      this.state.unlockedParticles[particle.id] = true
      this.state.particles[particle.id] = max(
        this.state.particles[particle.id] ?? dZero(),
        batch,
      )
    }
  }

  private recordGroupCompletion(groupId: string): void {
    if (this.state.stats.firstCompletedGroup) return
    const group = this.config.particleGroups.find((item) => item.id === groupId)
    if (group && isGroupCompleted(this.state, group)) {
      this.state.stats.firstCompletedGroup = group.id
    }
  }

  private checkPhase0Completion(): boolean {
    if (!shouldCompletePhase0(this.state, this.config)) return false
    this.state.phase = 'complete'
    if (this.state.stats.phase0CompletedAtSeconds === null) {
      this.state.stats.phase0CompletedAtSeconds = this.state.stats.playTimeSeconds
    }
    if (!this.state.stats.firstCompletedGroup) {
      this.state.stats.firstCompletedGroup = this.config.particleGroups[0]?.id ?? null
    }
    // 第0阶段结束后直接衔接 1A，不再要求玩家手动确认；能量与库存保留。
    activatePhase1State(this.state, this.config)
    return true
  }

  private enter0D(): void {
    this.state.phase = '0D'
    this.state.energy = dZero()
    this.state.reheatProgress = D(1)
  }

  private advance(dtSeconds: number): void {
    // 旧存档或开发者跳转可能停在 complete：下一帧自动衔接 1A。
    if (this.state.phase === 'complete' && !this.enterPhase1()) {
      this.state.stats.playTimeSeconds += dtSeconds
      return
    }

    if (isPhase1Stage(this.state.phase) || this.state.phase === 'complete1') {
      advancePhase1(this.state, this.config, dtSeconds)
      if (isPhase1Stage(this.state.phase)) {
        if (this.config.phase1.automationEnabled) {
          this.runPhase1AutomationTick(dtSeconds)
        }
        checkPhase1Transition(this.state, this.config)
      }
      this.state.stats.playTimeSeconds += dtSeconds
      return
    }

    this.state.energy = add(this.state.energy, this.getEnergyProduction().mul(dtSeconds))
    // 宇宙时间随当前时间流速累计：v(tₚ/秒) × 1 tₚ 的秒数 × Δt
    this.state.universeTime = add(
      this.state.universeTime,
      this.getTimeFlow()
        .mul(this.config.phase0.planckTimeSeconds)
        .mul(dtSeconds),
    )

    if (this.state.phase === '0C') {
      const gain = this.getTimeFlow()
        .div(this.config.phase0.reheatRateDivisor)
        .mul(dtSeconds)
      this.state.reheatProgress = this.state.reheatProgress.add(gain).min(1)
      if (this.state.reheatProgress.gte(1)) {
        this.enter0D()
      }
    }

    if (this.state.phase === '0D') {
      const rate = this.getParticleAutoProductionRate()
      if (rate.gt(0)) {
        for (const particle of this.config.particles) {
          if (!this.state.unlockedParticles[particle.id]) continue
          this.state.particles[particle.id] = add(
            this.state.particles[particle.id] ?? dZero(),
            rate.mul(dtSeconds),
          )
        }
      }
    }

    this.state.stats.playTimeSeconds += dtSeconds
    this.checkPhase0Completion()
  }
}
