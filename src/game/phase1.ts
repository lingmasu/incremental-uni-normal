import type {
  ExciterId,
  GameConfig,
  ParticleId,
  Phase,
  Phase1Stage,
  ResonanceId,
  TuningId,
} from '../config'
import { D, add, dZero, min, pow, type Decimal } from '../utils/bigNumber'
import type { GameState, Phase1AutomationId, Phase1State } from './types'

/** 热平衡只比较这四种激发线的粒子库存，不依赖等级或其他粒子。 */
export const HEAT_BALANCE_PARTICLE_IDS: ExciterId[] = [
  'up',
  'down',
  'electron',
  'photon',
]

export const EXCITER_IDS: ExciterId[] = [...HEAT_BALANCE_PARTICLE_IDS]

export const RESONANCE_IDS: ResonanceId[] = [
  'electronNeutrino',
  'muon',
  'muonNeutrino',
  'charm',
  'strange',
  'tau',
  'tauNeutrino',
  'bottom',
  'top',
  'W',
  'Z',
]

export const HEAVY_AUTO_IDS: ParticleId[] = [...RESONANCE_IDS, 'higgs', 'darkMatter']

export const TUNING_IDS: TuningId[] = [
  'up',
  'down',
  'electron',
  'photon',
  'gluon',
  'higgs',
  'W',
  'Z',
  'electronNeutrino',
  'muonNeutrino',
  'tauNeutrino',
  'muon',
  'tau',
  'charm',
  'strange',
  'bottom',
  'top',
]

export const PHASE1_AUTOMATION_IDS: Phase1AutomationId[] = [
  'exciterUp',
  'exciterDown',
  'exciterElectron',
  'exciterPhoton',
  'heatBath',
  'vacuum',
  'resonanceActivate',
  'resonanceRefine',
  'higgs',
  'gluonField',
  'fluxTube',
  'assembly',
  'bindingRecovery',
  'stabilizer',
  'assembleProton',
  'assembleNeutron',
]

export const RESONANCE_PARTICLE: Record<ResonanceId, ParticleId> = {
  electronNeutrino: 'electronNeutrino',
  muon: 'muon',
  muonNeutrino: 'muonNeutrino',
  charm: 'charm',
  strange: 'strange',
  tau: 'tau',
  tauNeutrino: 'tauNeutrino',
  bottom: 'bottom',
  top: 'top',
  W: 'W',
  Z: 'Z',
}

export interface TuningModeMeta {
  id: TuningId
  symbol: string
  name: string
  effect: string
}

export const TUNING_MODES: TuningModeMeta[] = [
  { id: 'up', symbol: 'u', name: '上夸克弦', effect: '上夸克产量 +5%' },
  { id: 'down', symbol: 'd', name: '下夸克弦', effect: '下夸克产量 +5%' },
  { id: 'electron', symbol: 'e', name: '电子弦', effect: '电子产量 +5%' },
  { id: 'photon', symbol: 'γ', name: '光子弦', effect: '能量产量 +5%' },
  { id: 'gluon', symbol: 'g', name: '胶子弦', effect: '胶子产量 +5%' },
  { id: 'higgs', symbol: 'H', name: '希格斯弦', effect: '四条激发线粒子产量 +3%' },
  { id: 'W', symbol: 'W', name: '弱核力弦', effect: '弱核力转换价格 -5%' },
  { id: 'Z', symbol: 'Z', name: '中性弦', effect: '能量产量 +5%' },
  { id: 'electronNeutrino', symbol: 'νe', name: '电子中微子弦', effect: '离线粒子产量 +5%' },
  { id: 'muonNeutrino', symbol: 'νμ', name: 'μ中微子弦', effect: '离线能量产量 +5%' },
  { id: 'tauNeutrino', symbol: 'ντ', name: 'τ中微子弦', effect: '离线装配速度 +5%' },
  { id: 'muon', symbol: 'μ', name: 'μ子弦', effect: '共振爆发持续时间 +5%' },
  { id: 'tau', symbol: 'τ', name: 'τ子弦', effect: '共振爆发产量 +5%' },
  { id: 'charm', symbol: 'c', name: '粲夸克弦', effect: '装配速度 +5%' },
  { id: 'strange', symbol: 's', name: '奇夸克弦', effect: '结合能返还 +5%（相对值）' },
  { id: 'bottom', symbol: 'b', name: '底夸克弦', effect: '核子能量成本 -3%' },
  { id: 'top', symbol: 't', name: '顶夸克弦', effect: '能量与四条激发线产量 +3%' },
]

const DEFAULT_TUNING = Object.fromEntries(
  TUNING_IDS.map((id) => [id, 0]),
) as Record<TuningId, number>

const DEFAULT_AUTOMATION = Object.fromEntries(
  PHASE1_AUTOMATION_IDS.map((id) => [id, false]),
) as Record<Phase1AutomationId, boolean>

const DEFAULT_TIMERS = Object.fromEntries(
  PHASE1_AUTOMATION_IDS.map((id) => [id, 0]),
) as Record<Phase1AutomationId, number>

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(1, Math.max(0, value))
}

export function isPhase1Stage(phase: Phase): phase is Phase1Stage {
  return phase === '1A' || phase === '1B' || phase === '1C' || phase === '1D'
}

export function isPhase1Phase(phase: Phase): boolean {
  return isPhase1Stage(phase) || phase === 'complete1'
}

export function createPhase1State(
  _config: GameConfig,
  entered = false,
): Phase1State {
  return {
    entered,
    logTime: D(-32),
    n: dZero(),
    vacuumCoolingUsed: 0,
    vacuumCoolingCooldown: 0,
    preheatTarget: null,
    preheatProgress: 0,
    preheatCooldown: 0,
    electroweakUnlocked: false,
    exciters: {
      up: entered ? 1 : 0,
      down: entered ? 1 : 0,
      electron: entered ? 1 : 0,
      photon: entered ? 1 : 0,
    },
    heatBathLevel: 0,
    vacuumLevel: 0,
    timeWarpLevel: 0,
    higgsLevel: 0,
    electromagneticLevel: 0,
    resonances: Object.fromEntries(
      RESONANCE_IDS.map((id) => [id, 0]),
    ) as Record<ResonanceId, number>,
    gluonFieldLevel: 0,
    fluxTubeLevel: 0,
    assemblyLevel: 0,
    bindingRecoveryLevel: 0,
    stabilizerLevel: 0,
    ratioControllerUnlocked: false,
    ratioControllerEnabled: false,
    protons: dZero(),
    neutrons: dZero(),
    nucleonsAssembled1C: dZero(),
    tuning: { ...DEFAULT_TUNING },
    automation: { ...DEFAULT_AUTOMATION },
    automationTimers: { ...DEFAULT_TIMERS },
    assemblyProgress: { proton: 0, neutron: 0 },
    ratioControllerTimer: 0,
  }
}

/** 进入第1阶段时把四条激发线设为 1 级，并用带入的 u/d/e 库存初始化 N。 */
export function preparePhase1State(state: GameState): void {
  const p = state.phase1
  p.entered = true
  for (const id of EXCITER_IDS) {
    if (p.exciters[id] < 1) p.exciters[id] = 1
  }
  p.logTime = D(-32)
  p.vacuumCoolingUsed = 0
  p.vacuumCoolingCooldown = 0
  p.preheatTarget = null
  p.preheatProgress = 0
  p.preheatCooldown = 0
  const carried = (state.particles.up ?? dZero())
    .add(state.particles.down ?? dZero())
    .add(state.particles.electron ?? dZero())
  if (p.n.lt(carried)) p.n = carried
}

/** 从第0阶段完成态自动进入 1A：补齐粒子解锁、初始化第1阶段；能量与粒子库存保留。 */
export function activatePhase1State(state: GameState, config: GameConfig): void {
  // 第1阶段必然发生在第0阶段完成之后，此时引力应保持已点亮。
  state.gravityUnlocked = true
  for (const particle of config.particles) {
    state.unlockedParticles[particle.id] = true
  }
  preparePhase1State(state)
  state.phase = '1A'
}

export function countActivatedResonances(state: GameState): number {
  return RESONANCE_IDS.filter((id) => (state.phase1.resonances[id] ?? 0) >= 1).length
}

export function countRefinements(state: GameState): number {
  let total = 0
  for (const id of RESONANCE_IDS) {
    total += Math.max(0, (state.phase1.resonances[id] ?? 0) - 1)
  }
  return total
}

/** 热平衡 +25% 的四条激发线粒子库存最大/最小比上限。 */
export const HEAT_BALANCE_RATIO_BONUS_25 = 1.25
/** 热平衡 +15% 的四条激发线粒子库存最大/最小比上限。 */
export const HEAT_BALANCE_RATIO_BONUS_15 = 2

/**
 * 热平衡差距：u/d/e/γ 四条激发线当前粒子库存的最大/最小比。
 * 1 表示完全相等；数值越大表示库存越不平衡。
 */
export function getHeatBalanceRatio(state: GameState): number {
  const counts = HEAT_BALANCE_PARTICLE_IDS.map(
    (id) => state.particles[id] ?? dZero(),
  )
  let max = counts[0]
  let min = counts[0]
  for (const count of counts) {
    if (count.gt(max)) max = count
    if (count.lt(min)) min = count
  }
  if (max.lte(0)) return 1
  if (min.lte(0)) return Infinity
  return max.div(min).toNumber()
}

export function getHeatBalanceMultiplier(state: GameState): number {
  const ratio = getHeatBalanceRatio(state)
  if (ratio <= HEAT_BALANCE_RATIO_BONUS_25) return 1.25
  if (ratio <= HEAT_BALANCE_RATIO_BONUS_15) return 1.15
  return 1
}

export function getResonanceRqMultiplier(
  state: GameState,
  config: GameConfig,
): Decimal {
  const r = countActivatedResonances(state)
  const q = countRefinements(state)
  return D(1)
    .add(D(config.phase1.resonanceActivationBonus).mul(r))
    .add(D(config.phase1.resonanceRefineBonus).mul(q))
}

/** 12 类重粒子（不含暗物质）的饱和被动加成 S */
export function getHeavySaturationBonus(state: GameState, config: GameConfig): number {
  const half = D(config.phase1.heavySaturationHalf)
  let total = 0
  for (const id of [...RESONANCE_IDS, 'higgs'] as ParticleId[]) {
    const q = state.particles[id] ?? dZero()
    if (q.lte(0)) continue
    const ratio = q.div(q.add(half)).toNumber()
    total += config.phase1.heavySaturationCap * ratio
  }
  return total
}

export function getPhase1DarkMatterMultiplier(
  state: GameState,
  config: GameConfig,
): Decimal {
  const amount = state.particles.darkMatter ?? dZero()
  const capped = amount.min(config.phase1.darkMatterBonusCapUnits)
  return D(1).add(D(config.phase1.darkMatterBonusPerUnit).mul(capped))
}

export function getTimeWarpMultiplier(state: GameState, config: GameConfig): Decimal {
  return D(1).add(
    D(config.phase1.timeWarpProductionBonus).mul(state.phase1.timeWarpLevel),
  )
}

export function getRadiationPressure(state: GameState, config: GameConfig): Decimal {
  const level = state.phase1.electromagneticLevel
  if (level <= 0) return D(1)
  const photons = state.particles.photon ?? dZero()
  if (photons.lte(0)) return D(1)
  const half = D(config.phase1.radiationHalfSaturation)
  const ratio = photons.div(photons.add(half))
  return D(1).add(D(config.phase1.radiationPressurePerLevel * level).mul(ratio))
}

export function getPhase1EnergyProduction(
  state: GameState,
  config: GameConfig,
): Decimal {
  const p = state.phase1
  if (!p.entered || !isPhase1Phase(state.phase)) return dZero()
  const p1 = config.phase1
  const nFactor = D(1).add(min(p.n, p1.nEnergyCap).div(p1.nEnergyDivisor))
  const vacuum = pow(p1.vacuumEnergyMultiplier, p.vacuumLevel)
  const heavy = D(1 + getHeavySaturationBonus(state, config))
  const darkMatter = getPhase1DarkMatterMultiplier(state, config)
  const timeWarp = getTimeWarpMultiplier(state, config)
  const radiation = getRadiationPressure(state, config)
  const gammaPoint = D(1).add(D(0.05).mul(p.tuning.photon))
  const zPoint = D(1).add(D(0.05).mul(p.tuning.Z))
  const tPoint = D(1).add(D(0.03).mul(p.tuning.top))

  return D(p1.baseEnergyPerSecond)
    .mul(nFactor)
    .mul(getResonanceRqMultiplier(state, config))
    .mul(vacuum)
    .mul(heavy)
    .mul(darkMatter)
    .mul(timeWarp)
    .mul(radiation)
    .mul(gammaPoint)
    .mul(zPoint)
    .mul(tPoint)
}

/** 单条激发线的粒子产量（个/秒） */
export function getPhase1LineRate(
  state: GameState,
  config: GameConfig,
  id: ExciterId,
): Decimal {
  const p = state.phase1
  if (!p.entered || !isPhase1Phase(state.phase)) return dZero()
  const level = p.exciters[id] ?? 0
  if (level < 1) return dZero()
  const p1 = config.phase1
  const base = D(p1.exciterBaseProduction).mul(
    pow(p1.exciterProductionGrowth, level - 1),
  )
  const lineTuning =
    id === 'photon' ? D(1) : D(1).add(D(0.05).mul(p.tuning[id]))
  const typeCoefficient =
    id === 'electron' || id === 'photon'
      ? p.electroweakUnlocked
        ? D(1.1).mul(
            D(1).add(D(p1.electromagneticProductionBonus).mul(p.electromagneticLevel)),
          )
        : D(1)
      : D(1)

  return base
    .mul(p1.particleProductionMultiplier)
    .mul(pow(p1.heatBathProductionMultiplier, p.heatBathLevel))
    .mul(getHeatBalanceMultiplier(state))
    .mul(getResonanceRqMultiplier(state, config))
    .mul(pow(p1.higgsProductionMultiplier, p.higgsLevel))
    .mul(getTimeWarpMultiplier(state, config))
    .mul(D(1).add(D(0.03).mul(p.tuning.higgs)))
    .mul(D(1).add(D(0.03).mul(p.tuning.top)))
    .mul(lineTuning)
    .mul(typeCoefficient)
}

export function getPhase1GluonRate(
  state: GameState,
  config: GameConfig,
): Decimal {
  const p = state.phase1
  if (!p.entered || !isPhase1Phase(state.phase)) return dZero()
  const p1 = config.phase1
  // 胶子从进入第1阶段起随重粒子自动产生；胶子场等级在此基础上追加产量。
  const baseline = getPhase1HeavyRate(state, config)
  const field =
    p.gluonFieldLevel < 1
      ? dZero()
      : D(p1.gluonBaseProduction).mul(
          pow(p1.gluonProductionGrowth, p.gluonFieldLevel - 1),
        )
  return baseline.add(field.mul(D(p1.particleProductionMultiplier))).mul(
    D(1).add(D(0.05).mul(p.tuning.gluon)),
  )
}

export function getPhase1HeavyRate(
  state: GameState,
  config: GameConfig,
): Decimal {
  if (!state.phase1.entered || !isPhase1Phase(state.phase)) return dZero()
  return getPhase1EnergyProduction(state, config)
    .div(config.phase1.heavyAutoDivisor)
    .mul(config.phase1.particleProductionMultiplier)
}

/** 弱电预热总成本：目标共振激活费 × 配置比例。 */
export function getPreheatTotalCost(
  config: GameConfig,
  resonanceId: ResonanceId,
): Decimal {
  return D(config.phase1.resonanceBaseCost[resonanceId]).mul(
    config.phase1.preheatCostRatio,
  )
}

/**
 * 弱电预热单次注入成本：按几何增长分配总成本。
 * 总成本保持不变，第 i 次注入（0 起）权重为 growth^i。
 */
export function getPreheatStepCost(
  config: GameConfig,
  resonanceId: ResonanceId,
  stepIndex = 0,
): Decimal {
  const p1 = config.phase1
  const steps = Math.max(1, p1.preheatSteps)
  const index = Math.min(Math.max(0, Math.floor(stepIndex)), steps - 1)
  const growth = p1.preheatCostGrowth
  const weight = Math.pow(growth, index)
  const totalWeight =
    Math.abs(growth - 1) < 1e-9
      ? steps
      : (Math.pow(growth, steps) - 1) / (growth - 1)
  return getPreheatTotalCost(config, resonanceId).mul(weight / totalWeight)
}

/** 已注入 stepCount 次时累计投入的能量（按几何增长逐次累加）。 */
export function getPreheatSpentCost(
  config: GameConfig,
  resonanceId: ResonanceId,
  stepCount = 0,
): Decimal {
  const steps = Math.max(1, config.phase1.preheatSteps)
  const count = Math.min(steps, Math.max(0, Math.floor(stepCount)))
  let total = dZero()
  for (let index = 0; index < count; index += 1) {
    total = total.add(getPreheatStepCost(config, resonanceId, index))
  }
  return total
}

export function getPhase1ParticleRate(
  state: GameState,
  config: GameConfig,
  particleId: ParticleId,
): Decimal {
  if (particleId === 'up') return getPhase1LineRate(state, config, 'up')
  if (particleId === 'down') return getPhase1LineRate(state, config, 'down')
  if (particleId === 'electron') return getPhase1LineRate(state, config, 'electron')
  if (particleId === 'photon') return getPhase1LineRate(state, config, 'photon')
  if (particleId === 'gluon') return getPhase1GluonRate(state, config)
  return getPhase1HeavyRate(state, config)
}

export function getConfinement(state: GameState, config: GameConfig): number {
  return clamp01(state.phase1.gluonFieldLevel * config.phase1.confinementPerLevel)
}

export function getTotalNucleons(state: GameState): Decimal {
  return state.phase1.protons.add(state.phase1.neutrons)
}

export function getRawStability(state: GameState): number {
  const p = state.phase1.protons
  const n = state.phase1.neutrons
  const total = p.add(n)
  if (total.lte(0)) return 0
  return clamp01(1 - p.sub(n).abs().div(total).toNumber())
}

export function getEffectiveStability(state: GameState, config: GameConfig): number {
  return clamp01(
    getRawStability(state) +
      config.phase1.stabilizerStabilityPerLevel * state.phase1.stabilizerLevel,
  )
}

export function getAssemblySpeed(
  state: GameState,
  config: GameConfig,
): Decimal {
  const p = state.phase1
  if (!p.entered || !isPhase1Phase(state.phase)) return dZero()
  if (p.assemblyLevel < 1) return dZero()
  const p1 = config.phase1
  let speed = D(p1.assemblyBaseSpeed)
    .mul(pow(p1.assemblySpeedGrowth, p.assemblyLevel - 1))
    .mul(D(1).add(D(p1.fluxTubeSpeedBonus).mul(p.fluxTubeLevel)))
    .mul(D(1).add(D(0.05).mul(p.tuning.charm)))
    .mul(getConfinement(state, config))

  if (state.phase === '1D' || state.phase === 'complete1') {
    speed = speed.mul(D(0.5 + 0.5 * getEffectiveStability(state, config)))
  }
  return speed
}

export function getNucleonEnergyCost(
  state: GameState,
  config: GameConfig,
): Decimal {
  const p1 = config.phase1
  return D(p1.nucleonEnergyCost)
    .mul(p1.strongForceDiscount)
    .mul(D(1).sub(D(0.03).mul(state.phase1.tuning.bottom)))
}

export function getBindingRefundRate(
  state: GameState,
  config: GameConfig,
): number {
  const p = state.phase1
  const p1 = config.phase1
  const base =
    p1.bindingRefundPerLevel *
    p.bindingRecoveryLevel *
    (1 + 0.05 * p.tuning.strange)
  const strangeBonus = (p.resonances.strange ?? 0) >= 1 ? p1.strangeResonanceRefundBonus : 0
  return Math.min(p1.bindingRefundCap, Math.max(0, base + strangeBonus))
}

export function getNetNucleonEnergyCost(
  state: GameState,
  config: GameConfig,
): Decimal {
  return getNucleonEnergyCost(state, config).mul(1 - getBindingRefundRate(state, config))
}

export function getWeakConversionCost(
  state: GameState,
  config: GameConfig,
): Decimal {
  const p = state.phase1
  const p1 = config.phase1
  return D(p1.weakConversionBaseCost)
    .mul(p1.weakConversionDiscount)
    .mul(pow(p1.stabilizerWeakPriceMultiplier, p.stabilizerLevel))
    .mul(D(1).sub(D(p1.weakConversionTuningBonus).mul(p.tuning.W)))
}

export function isWeakConversionUnlocked(state: GameState): boolean {
  return state.phase1.electroweakUnlocked
}

export function getTuningTotalPoints(
  state: GameState,
  config: GameConfig,
): number {
  const p = state.phase1
  const p1 = config.phase1
  const resonance = Math.min(
    p1.tuningResonancePoints,
    countActivatedResonances(state),
  )
  const gluon = Math.min(
    p1.tuningGluonPointsPerLevel,
    p.gluonFieldLevel,
  )
  const assembly1C = Math.min(
    p1.tuningAssembly1CPointsCap,
    Math.floor(p.nucleonsAssembled1C.div(p1.tuningAssembly1CDivisor).toNumber()),
  )
  const assembly1D =
    state.phase === '1D' || state.phase === 'complete1'
      ? Math.min(
          p1.tuningAssembly1DPointsCap,
          Math.floor(getTotalNucleons(state).div(p1.tuningAssembly1DDivisor).toNumber()),
        )
      : 0
  const stabilizer = Math.min(
    p1.tuningStabilizerPointsPerLevel,
    p.stabilizerLevel,
  )
  const total = resonance + gluon + assembly1C + assembly1D + stabilizer
  // 文档上限 54：11 + 10 + 10 + 15 + 8
  return Math.min(54, total)
}

export function getTuningAllocated(state: GameState): number {
  return TUNING_IDS.reduce((total, id) => total + (state.phase1.tuning[id] ?? 0), 0)
}

export function getTuningAvailable(state: GameState, config: GameConfig): number {
  return Math.max(0, getTuningTotalPoints(state, config) - getTuningAllocated(state))
}

export function isTuningUnlocked(state: GameState): boolean {
  return (
    (state.phase === '1C' || state.phase === '1D' || state.phase === 'complete1') &&
    state.phase1.gluonFieldLevel >= 1
  )
}

export function getTimeWarpMaxForPhase(
  state: GameState,
  config: GameConfig,
): number {
  const stage = isPhase1Stage(state.phase) ? state.phase : '1D'
  return Math.min(config.phase1.timeWarpMaxLevel, config.phase1.timeWarpUnlock[stage])
}

export function getPhase1TimeFlowK(
  state: GameState,
  config: GameConfig,
): number {
  const stage = isPhase1Stage(state.phase) ? state.phase : '1D'
  return config.phase1.timeFlowK[stage] * Math.pow(
    config.phase1.timeWarpFlowMultiplier,
    state.phase1.timeWarpLevel,
  )
}

export interface Phase1Progress {
  ratio: number
  reached: boolean
  current: Decimal
  goal: Decimal
}

export function getPhase1Progress(
  state: GameState,
  config: GameConfig,
): Phase1Progress {
  const p1 = config.phase1
  const p = state.phase1
  if (!p.entered) return { ratio: 0, reached: false, current: dZero(), goal: dZero() }

  switch (state.phase) {
    case '1A': {
      const goal = D(p1.goal1AN)
      const heatRatio = getHeatBalanceRatio(state)
      const heatFactor =
        heatRatio <= HEAT_BALANCE_RATIO_BONUS_25
          ? 1
          : heatRatio <= HEAT_BALANCE_RATIO_BONUS_15
            ? 0.75
            : 0.4
      return {
        ratio: clamp01(Math.min(p.n.div(goal).toNumber(), heatFactor)),
        reached: p.n.gte(goal) && heatRatio <= HEAT_BALANCE_RATIO_BONUS_25,
        current: p.n,
        goal,
      }
    }
    case '1B': {
      const activated = countActivatedResonances(state)
      const refinements = countRefinements(state)
      const ratio = clamp01(
        (activated / 11 + Math.min(refinements, p1.goal1BRefines) / p1.goal1BRefines) / 2,
      )
      return {
        ratio,
        reached: activated >= 11 && refinements >= p1.goal1BRefines,
        current: D(activated * 100 + refinements),
        goal: D(11 * 100 + p1.goal1BRefines),
      }
    }
    case '1C': {
      const goal = D(p1.goal1CNucleons)
      const nucleons = getTotalNucleons(state)
      const ratio = Math.min(
        nucleons.div(goal).toNumber(),
        getConfinement(state, config) / p1.goal1CConfinement,
        getTuningAllocated(state) / p1.goal1CTuning,
      )
      return {
        ratio: clamp01(ratio),
        reached:
          nucleons.gte(goal) &&
          getConfinement(state, config) >= p1.goal1CConfinement &&
          getTuningAllocated(state) >= p1.goal1CTuning,
        current: nucleons,
        goal,
      }
    }
    case '1D': {
      const totalGoal = D(p1.goal1DNucleons)
      const protonGoal = D(p1.goal1DProtons)
      const neutronGoal = D(p1.goal1DNeutrons)
      const ratios = [
        getTotalNucleons(state).div(totalGoal).toNumber(),
        p.protons.div(protonGoal).toNumber(),
        p.neutrons.div(neutronGoal).toNumber(),
        getEffectiveStability(state, config) / p1.goal1DStability,
        getTuningAllocated(state) / p1.goal1DTuning,
      ]
      return {
        ratio: clamp01(Math.min(...ratios)),
        reached:
          getTotalNucleons(state).gte(totalGoal) &&
          p.protons.gte(protonGoal) &&
          p.neutrons.gte(neutronGoal) &&
          getEffectiveStability(state, config) >= p1.goal1DStability &&
          getTuningAllocated(state) >= p1.goal1DTuning,
        current: getTotalNucleons(state),
        goal: totalGoal,
      }
    }
    case 'complete1':
      return { ratio: 1, reached: true, current: D(1), goal: D(1) }
    default:
      return { ratio: 0, reached: false, current: dZero(), goal: dZero() }
  }
}

export function getTimeThresholdForPhase(
  phase: Phase,
  config: GameConfig,
): number | null {
  if (phase === '1A') return config.phase1.timeThreshold['1B']
  if (phase === '1B') return config.phase1.timeThreshold['1C']
  if (phase === '1C') return config.phase1.timeThreshold['1D']
  return null
}

/**
 * 1A → 1B 时结算弱电预热：
 * - 100%：目标共振免费激活，不发放爆发，正常计入 11 个激活目标；
 * - 未满 100%：返还已投入能量，不触发预激活。
 */
function applyPreheatOnPhase1B(state: GameState, config: GameConfig): void {
  const p = state.phase1
  const target = p.preheatTarget
  if (!target) {
    p.preheatProgress = 0
    p.preheatCooldown = 0
    return
  }

  if (p.preheatProgress >= 1) {
    if ((p.resonances[target] ?? 0) < 1) {
      p.resonances[target] = 1
    }
  } else if (p.preheatProgress > 0) {
    const stepsDone = Math.round(
      p.preheatProgress * Math.max(1, config.phase1.preheatSteps),
    )
    const refund = getPreheatSpentCost(config, target, stepsDone)
    state.energy = state.energy.add(refund)
    p.preheatTarget = null
    p.preheatProgress = 0
  }
  p.preheatCooldown = 0
}

/** 检查并执行第1阶段切换；返回新阶段或 null。 */
export function checkPhase1Transition(
  state: GameState,
  config: GameConfig,
): Phase | null {
  const p = state.phase1
  if (!p.entered) return null
  const p1 = config.phase1

  if (state.phase === '1A') {
    if (
      p.logTime.gte(p1.timeThreshold['1B']) &&
      p.n.gte(p1.goal1AN) &&
      getHeatBalanceRatio(state) <= HEAT_BALANCE_RATIO_BONUS_25
    ) {
      state.phase = '1B'
      applyPreheatOnPhase1B(state, config)
      return '1B'
    }
    return null
  }

  if (state.phase === '1B') {
    if (
      p.logTime.gte(p1.timeThreshold['1C']) &&
      countActivatedResonances(state) >= 11 &&
      countRefinements(state) >= p1.goal1BRefines
    ) {
      state.phase = '1C'
      return '1C'
    }
    return null
  }

  if (state.phase === '1C') {
    if (
      p.logTime.gte(p1.timeThreshold['1D']) &&
      getTotalNucleons(state).gte(p1.goal1CNucleons) &&
      getConfinement(state, config) >= p1.goal1CConfinement &&
      getTuningAllocated(state) >= p1.goal1CTuning
    ) {
      state.phase = '1D'
      return '1D'
    }
    return null
  }

  if (state.phase === '1D') {
    const ready =
      getTotalNucleons(state).gte(p1.goal1DNucleons) &&
      p.protons.gte(p1.goal1DProtons) &&
      p.neutrons.gte(p1.goal1DNeutrons) &&
      getEffectiveStability(state, config) >= p1.goal1DStability &&
      getTuningAllocated(state) >= p1.goal1DTuning
    if (ready) {
      state.phase = 'complete1'
      if (state.stats.phase1CompletedAtSeconds === null) {
        state.stats.phase1CompletedAtSeconds = state.stats.playTimeSeconds
      }
      return 'complete1'
    }
  }

  return null
}

function tryConsumeLine(
  state: GameState,
  particleId: ParticleId,
  amount: number,
): boolean {
  const current = state.particles[particleId] ?? dZero()
  if (current.lt(amount)) return false
  state.particles[particleId] = current.sub(amount)
  return true
}

/** 尝试完成一次质子或中子装配；成功后立即结算结合能返还。 */
export function tryAssembleNucleon(
  state: GameState,
  config: GameConfig,
  kind: 'proton' | 'neutron',
): boolean {
  if (state.phase !== '1C' && state.phase !== '1D' && state.phase !== 'complete1') {
    return false
  }
  const cost = getNucleonEnergyCost(state, config)
  if (state.energy.lt(cost)) return false

  const upCost = kind === 'proton' ? 2 : 1
  const downCost = kind === 'proton' ? 1 : 2
  const up = state.particles.up ?? dZero()
  const down = state.particles.down ?? dZero()
  const gluon = state.particles.gluon ?? dZero()
  if (up.lt(upCost) || down.lt(downCost) || gluon.lt(1)) return false

  tryConsumeLine(state, 'up', upCost)
  tryConsumeLine(state, 'down', downCost)
  tryConsumeLine(state, 'gluon', 1)

  const refund = cost.mul(getBindingRefundRate(state, config))
  state.energy = state.energy.sub(cost).add(refund)

  if (kind === 'proton') state.phase1.protons = state.phase1.protons.add(1)
  else state.phase1.neutrons = state.phase1.neutrons.add(1)

  if (state.phase === '1C') {
    state.phase1.nucleonsAssembled1C =
      state.phase1.nucleonsAssembled1C.add(1)
  }
  return true
}

/** 手动/比例控制器使用的弱核力转换：消耗能量，把一个核子换成另一种。 */
export function tryConvertNucleon(
  state: GameState,
  config: GameConfig,
  from: 'proton' | 'neutron',
): boolean {
  if (!isWeakConversionUnlocked(state)) return false
  if (state.phase !== '1C' && state.phase !== '1D' && state.phase !== 'complete1') {
    return false
  }
  const p = state.phase1
  if (from === 'proton' && p.protons.lt(1)) return false
  if (from === 'neutron' && p.neutrons.lt(1)) return false
  const cost = getWeakConversionCost(state, config)
  if (state.energy.lt(cost)) return false

  state.energy = state.energy.sub(cost)
  if (from === 'proton') {
    p.protons = p.protons.sub(1)
    p.neutrons = p.neutrons.add(1)
  } else {
    p.neutrons = p.neutrons.sub(1)
    p.protons = p.protons.add(1)
  }
  return true
}

function advanceAssembly(
  state: GameState,
  config: GameConfig,
  dtSeconds: number,
  speedMultiplier = 1,
): void {
  // 自动化暂时关闭时，装配线开关一并暂停，避免旧存档静默自动生产。
  if (!config.phase1.automationEnabled) return
  const p = state.phase1
  const speed = getAssemblySpeed(state, config).mul(speedMultiplier)
  if (speed.lte(0)) return
  const gain = speed.mul(dtSeconds).toNumber()
  const process = (kind: 'proton' | 'neutron') => {
    const enabled =
      p.automation[kind === 'proton' ? 'assembleProton' : 'assembleNeutron']
    if (!enabled) return
    p.assemblyProgress[kind] += gain
    let guard = 0
    while (p.assemblyProgress[kind] >= 1 && guard < 1_000_000) {
      if (!tryAssembleNucleon(state, config, kind)) {
        p.assemblyProgress[kind] = Math.min(p.assemblyProgress[kind], 1)
        break
      }
      p.assemblyProgress[kind] -= 1
      guard += 1
    }
  }
  process('proton')
  process('neutron')
}

function advanceRatioController(
  state: GameState,
  config: GameConfig,
  dtSeconds: number,
): void {
  const p = state.phase1
  if (!p.ratioControllerUnlocked || !p.ratioControllerEnabled) return
  if (state.phase !== '1D' && state.phase !== 'complete1') return
  const interval = config.phase1.ratioControllerInterval
  p.ratioControllerTimer += dtSeconds
  let guard = 0
  while (p.ratioControllerTimer >= interval && guard < 10_000) {
    p.ratioControllerTimer -= interval
    guard += 1
    // 每次检查持续转换，直到比例进入容差或能量不足。
    let conversions = 0
    while (conversions < 100_000) {
      const total = getTotalNucleons(state)
      if (total.lte(0)) break
      const diff = p.protons.sub(p.neutrons).abs().div(total).toNumber()
      if (diff <= config.phase1.ratioControllerTolerance) break
      const from = p.protons.gte(p.neutrons) ? 'proton' : 'neutron'
      if (!tryConvertNucleon(state, config, from)) break
      conversions += 1
    }
  }
}

export interface Phase1AdvanceOptions {
  offline?: boolean
}

/**
 * 第1阶段的生产推进：能量、四条激发线、胶子、重粒子、核子装配与比例控制器。
 * 自动化购买由引擎单独执行；离线时以 offline=true 跳过购买并启用离线调律。
 */
export function advancePhase1(
  state: GameState,
  config: GameConfig,
  dtSeconds: number,
  options: Phase1AdvanceOptions = {},
): void {
  const p = state.phase1
  if (!p.entered || !isPhase1Phase(state.phase)) return
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return

  p.vacuumCoolingCooldown = Math.max(0, p.vacuumCoolingCooldown - dtSeconds)
  p.preheatCooldown = Math.max(0, p.preheatCooldown - dtSeconds)

  let energyRate = getPhase1EnergyProduction(state, config)
  if (options.offline) {
    energyRate = energyRate
      .mul(D(1 + 0.05 * p.tuning.muonNeutrino))
      .mul(D(state.gravityUnlocked ? config.phase0.offlineGravityMultiplier : 1))
  }
  state.energy = add(state.energy, energyRate.mul(dtSeconds))

  const k = getPhase1TimeFlowK(state, config)
  p.logTime = p.logTime.add(D(k * dtSeconds))

  for (const id of EXCITER_IDS) {
    let rate = getPhase1LineRate(state, config, id)
    if (options.offline) rate = rate.mul(D(1 + 0.05 * p.tuning.electronNeutrino))
    if (rate.lte(0)) continue
    const gain = rate.mul(dtSeconds)
    const particleId: ParticleId =
      id === 'photon' ? 'photon' : id === 'electron' ? 'electron' : id
    state.particles[particleId] = add(state.particles[particleId] ?? dZero(), gain)
    if (id !== 'photon') p.n = p.n.add(gain)
  }

  const gluonRate = getPhase1GluonRate(state, config)
  if (gluonRate.gt(0)) {
    state.particles.gluon = add(
      state.particles.gluon ?? dZero(),
      gluonRate.mul(dtSeconds),
    )
  }

  const heavyRate = getPhase1HeavyRate(state, config)
  if (heavyRate.gt(0)) {
    const gain = heavyRate.mul(dtSeconds)
    for (const id of HEAVY_AUTO_IDS) {
      state.particles[id] = add(state.particles[id] ?? dZero(), gain)
    }
  }

  advanceAssembly(
    state,
    config,
    dtSeconds,
    options.offline ? 1 + 0.05 * p.tuning.tauNeutrino : 1,
  )
  advanceRatioController(state, config, dtSeconds)
  checkPhase1Transition(state, config)
}

/** 共振激活时的爆发奖励：c/b 60 秒 u/d，t 120 秒 u/d，τ 60 秒 e/γ。 */
export function grantResonanceBurst(
  state: GameState,
  config: GameConfig,
  resonanceId: ResonanceId,
): void {
  const p = state.phase1
  const durationMultiplier = 1 + 0.05 * p.tuning.muon
  const outputMultiplier = 1 + 0.05 * p.tuning.tau
  const addBurst = (particleId: ParticleId, seconds: number) => {
    const rate = getPhase1LineRate(state, config, particleId as ExciterId)
    if (rate.lte(0)) return
    const gain = rate
      .mul(seconds)
      .mul(durationMultiplier)
      .mul(outputMultiplier)
    state.particles[particleId] = (state.particles[particleId] ?? dZero()).add(gain)
    if (particleId !== 'photon') p.n = p.n.add(gain)
  }

  if (resonanceId === 'charm' || resonanceId === 'bottom') {
    addBurst('up', 60)
    addBurst('down', 60)
  } else if (resonanceId === 'top') {
    addBurst('up', 120)
    addBurst('down', 120)
  } else if (resonanceId === 'tau') {
    addBurst('electron', 60)
    addBurst('photon', 60)
  }
}

/** 第1阶段自动化购买；离线不调用。 */
export function runPhase1Automations(
  state: GameState,
  config: GameConfig,
  dtSeconds: number,
  handlers: {
    buyExciter(id: ExciterId): boolean
    buySupport(id: string): boolean
    buyResonance(id: ResonanceId): boolean
    refineResonance(id: ResonanceId): boolean
    buyHiggs(): boolean
  },
): void {
  if (!state.phase1.entered) return
  const p = state.phase1
  const p1 = config.phase1

  const tick = (id: Phase1AutomationId, interval: number, action: () => void) => {
    if (!p.automation[id]) return
    p.automationTimers[id] += dtSeconds
    let guard = 0
    while (p.automationTimers[id] >= interval && guard < 100) {
      p.automationTimers[id] -= interval
      guard += 1
      action()
    }
  }

  for (const id of EXCITER_IDS) {
    const automationId = `exciter${id === 'up' ? 'Up' : id === 'down' ? 'Down' : id === 'electron' ? 'Electron' : 'Photon'}` as Phase1AutomationId
    tick(automationId, p1.autoExciterInterval, () => {
      handlers.buyExciter(id)
    })
  }
  tick('heatBath', p1.autoSupportInterval, () => handlers.buySupport('heatBath'))
  tick('vacuum', p1.autoSupportInterval, () => handlers.buySupport('vacuum'))
  tick('higgs', p1.autoHiggsInterval, () => handlers.buyHiggs())
  tick('gluonField', p1.auto1CInterval, () => handlers.buySupport('gluonField'))
  tick('fluxTube', p1.auto1CInterval, () => handlers.buySupport('fluxTube'))
  tick('assembly', p1.auto1CInterval, () => handlers.buySupport('assembly'))
  tick('bindingRecovery', p1.auto1CInterval, () => handlers.buySupport('bindingRecovery'))
  tick('stabilizer', p1.auto1CInterval, () => handlers.buySupport('stabilizer'))
  tick('resonanceActivate', p1.autoResonanceInterval, () => {
    let best: ResonanceId | null = null
    let bestCost: Decimal | null = null
    for (const id of RESONANCE_IDS) {
      if ((p.resonances[id] ?? 0) >= 1) continue
      const cost = D(p1.resonanceBaseCost[id])
      if (state.energy.lt(cost)) continue
      if (!bestCost || cost.lt(bestCost)) {
        best = id
        bestCost = cost
      }
    }
    if (best) handlers.buyResonance(best)
  })
  tick('resonanceRefine', p1.autoResonanceInterval, () => {
    let best: ResonanceId | null = null
    let bestCost: Decimal | null = null
    for (const id of RESONANCE_IDS) {
      const level = p.resonances[id] ?? 0
      if (level < 1 || level >= 1 + p1.resonanceMaxRefine) continue
      const cost = D(p1.resonanceBaseCost[id])
        .mul(p1.resonanceRefineCostMultiplier)
        .mul(pow(p1.resonanceRefineCostGrowth, level - 1))
      if (state.energy.lt(cost)) continue
      if (!bestCost || cost.lt(bestCost)) {
        best = id
        bestCost = cost
      }
    }
    if (best) handlers.refineResonance(best)
  })
}
