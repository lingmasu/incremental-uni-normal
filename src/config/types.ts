/**
 * 数值与内容配置的类型契约。
 * 所有价格、产量、阈值均以字符串形式保存的十进制数值表达，避免配置层直接依赖大数实现。
 */

export type Phase =
  | '0A'
  | '0B'
  | '0C'
  | '0D'
  | 'complete'
  | '1A'
  | '1B'
  | '1C'
  | '1D'
  | 'complete1'

export type Phase0Stage = '0A' | '0B' | '0C' | '0D' | 'complete'
export type Phase1Stage = '1A' | '1B' | '1C' | '1D'

export type ParticleGroupId = 'G1' | 'G2' | 'G3' | 'G4' | 'G5'

/** 第1阶段四条激发线 */
export type ExciterId = 'up' | 'down' | 'electron' | 'photon'

/** 第1阶段的 11 种共振粒子（希格斯单列为升级线） */
export type ResonanceId =
  | 'electronNeutrino'
  | 'muon'
  | 'muonNeutrino'
  | 'charm'
  | 'strange'
  | 'tau'
  | 'tauNeutrino'
  | 'bottom'
  | 'top'
  | 'W'
  | 'Z'

/** 振动调律的 17 种弦 */
export type TuningId =
  | 'up'
  | 'down'
  | 'electron'
  | 'photon'
  | 'gluon'
  | 'higgs'
  | 'W'
  | 'Z'
  | 'electronNeutrino'
  | 'muonNeutrino'
  | 'tauNeutrino'
  | 'muon'
  | 'tau'
  | 'charm'
  | 'strange'
  | 'bottom'
  | 'top'

export type ParticleId =
  | 'darkMatter'
  | 'up'
  | 'down'
  | 'electron'
  | 'electronNeutrino'
  | 'photon'
  | 'charm'
  | 'strange'
  | 'muon'
  | 'muonNeutrino'
  | 'top'
  | 'bottom'
  | 'tau'
  | 'tauNeutrino'
  | 'gluon'
  | 'W'
  | 'Z'
  | 'higgs'

export type Decimals = 2 | 3 | 4

export interface ParticleDef {
  id: ParticleId
  name: string
  symbol: string
  group: ParticleGroupId
  /** 首次解锁消耗的能量，单位 Eₚ；每种另消耗 1 个弦模 */
  unlockCost: string
  /** 只写效果，不写理论解释 */
  effect: string
}

export interface ParticleGroupDef {
  id: ParticleGroupId
  name: string
  description: string
  particleIds: ParticleId[]
}

export interface PhaseInfo {
  phase: Phase
  /** 展示用短标签，如 0A */
  label: string
  /** 1 起算的阶段序号，用于界面显示 */
  index: number
  name: string
  subtitle: string
  goal: string
}

export interface Phase0Config {
  /** 每普朗克时间的基础能量，0A～0C 产量 = energyPerPlanck × v */
  energyPerPlanck: string
  /** 初始时间流速 v，单位 tₚ/现实秒 */
  baseTimeFlow: string
  /** 1 tₚ 对应的现实秒数，用于把时间流速换算成宇宙时间 */
  planckTimeSeconds: string
  gravityCost: string
  expansionCost: string
  curvatureBaseCost: string
  curvatureCostGrowth: number
  curvatureMaxLevel: number
  strongForceCost: string
  strongForceRequiredCurvature: number
  inflationCost: string
  inflationMaxLevel: number
  /** 空间暴胀对时间流速的乘数 */
  inflationFlowMultiplier: number
  /** 弦模基础价格；实际价格按已获取数量增长 */
  stringModeCost: string
  /** 每多获取 1 个弦模，价格乘以该倍率 */
  stringModeCostGrowth: number
  /** 弦模累计上限（17 种标准模型粒子 + 暗物质） */
  stringModeCap: number
  /** 自动产生使用的批次大小（1 批 = 1,000 个，解锁时不直接赠送） */
  particleUnlockBatch: string
  /** 再加热完成所需的每种粒子库存；高于自动产生批次 */
  particleCompletionBatch: string
  /** 粒子自动产生速率 = 能量产量 ÷ divisor × 批次大小 */
  particleAutoProductionDivisor: string
  /** 0C 再加热进度速率 = v ÷ divisor */
  reheatRateDivisor: string
  /** 暗物质每个提供的能量产量加成（小数比例） */
  darkMatterBonusPerUnit: number
  /** 暗物质加成的数量上限 */
  darkMatterBonusCapUnits: number
  /** 引力理论使离线产量按该倍率结算 */
  offlineGravityMultiplier: number
}

/** 第1阶段的全部平衡数值；文档中的占位值集中在这里，流程代码不得写死。 */
export interface Phase1Config {
  /** 临时开关：false 时隐藏自动化面板并停止所有自动购买/自动对产生。 */
  automationEnabled: boolean
  baseEnergyPerSecond: string
  nEnergyDivisor: string
  nEnergyCap: string
  heavySaturationHalf: string
  heavySaturationCap: number
  /** 重粒子自动产生：能量产量 ÷ divisor 个/秒 */
  heavyAutoDivisor: string
  darkMatterBonusPerUnit: number
  darkMatterBonusCapUnits: number

  exciterBaseCost: string
  exciterCostGrowth: number
  exciterBaseProduction: string
  exciterProductionGrowth: number
  /** 第1阶段全部粒子产量的全局倍率 */
  particleProductionMultiplier: number

  heatBathMaxLevel: number
  heatBathBaseCost: string
  heatBathCostGrowth: number
  heatBathProductionMultiplier: number

  vacuumMaxLevel: number
  vacuumBaseCost: string
  vacuumCostGrowth: number
  vacuumEnergyMultiplier: number

  timeWarpMaxLevel: number
  timeWarpBaseCost: string
  timeWarpCostGrowth: number
  timeWarpFlowMultiplier: number
  timeWarpProductionBonus: number

  /** 1B 一次性升级“电弱相变”的价格；购买后解锁弱核力与电磁力。 */
  electroweakCost: string

  higgsMaxLevel: number
  higgsBaseCost: string
  higgsCostGrowth: number
  higgsProductionMultiplier: number

  electromagneticMaxLevel: number
  electromagneticBaseCost: string
  electromagneticCostGrowth: number
  electromagneticProductionBonus: number
  radiationPressurePerLevel: number
  radiationHalfSaturation: string

  resonanceBaseCost: Record<ResonanceId, string>
  resonanceMaxRefine: number
  resonanceActivationBonus: number
  resonanceRefineBonus: number
  resonanceRefineCostMultiplier: number
  resonanceRefineCostGrowth: number

  gluonFieldMaxLevel: number
  gluonFieldBaseCost: string
  gluonFieldCostGrowth: number
  gluonBaseProduction: string
  gluonProductionGrowth: number
  confinementPerLevel: number

  fluxTubeMaxLevel: number
  fluxTubeBaseCost: string
  fluxTubeCostGrowth: number
  fluxTubeSpeedBonus: number
  fluxTubeGateLevel: number
  fluxTubeGateN: string
  fluxTubeGateNucleons: string

  assemblyMaxLevel: number
  assemblyBaseCost: string
  assemblyCostGrowth: number
  assemblyBaseSpeed: number
  assemblySpeedGrowth: number

  bindingMaxLevel: number
  bindingBaseCost: string
  bindingCostGrowth: number
  bindingRefundPerLevel: number
  bindingRefundCap: number
  strangeResonanceRefundBonus: number

  nucleonEnergyCost: string
  strongForceDiscount: number

  stabilizerMaxLevel: number
  stabilizerBaseCost: string
  stabilizerCostGrowth: number
  stabilizerStabilityPerLevel: number
  stabilizerWeakPriceMultiplier: number

  weakConversionBaseCost: string
  weakConversionDiscount: number
  weakConversionTuningBonus: number

  ratioControllerCost: string
  ratioControllerInterval: number
  ratioControllerTolerance: number

  tuningResetCost: string
  tuningMaxPerMode: number
  tuningResonancePoints: number
  tuningGluonPointsPerLevel: number
  tuningAssembly1CDivisor: number
  tuningAssembly1CPointsCap: number
  tuningAssembly1DDivisor: number
  tuningAssembly1DPointsCap: number
  tuningStabilizerPointsPerLevel: number

  /** 1A 真空冷却：每次点击推进的宇宙时间数量级 */
  vacuumCoolingPerClick: number
  /** 1A 真空冷却最多推进的数量级 */
  vacuumCoolingMaxOrders: number
  /** 真空冷却按钮的冷却秒数 */
  vacuumCoolingCooldown: number
  /** 真空冷却消耗的当前能量产量秒数 */
  vacuumCoolingEnergySeconds: number

  /** 弱电预热解锁所需的 N */
  preheatUnlockN: string
  /** 预热总成本占目标共振激活费的比例 */
  preheatCostRatio: number
  /** 预热注入次数；每次推进 1 / steps */
  preheatSteps: number
  /** 预热注入成本的几何增长倍率；总成本仍为目标激活费的固定比例 */
  preheatCostGrowth: number
  /** 预热注入冷却秒数 */
  preheatCooldown: number

  timeWarpUnlock: Record<Phase1Stage, number>
  timeFlowK: Record<Phase1Stage, number>
  timeThreshold: Record<'1B' | '1C' | '1D', number>

  goal1AN: string
  goal1BRefines: number
  goal1CNucleons: string
  goal1CConfinement: number
  goal1CTuning: number
  goal1DNucleons: string
  goal1DProtons: string
  goal1DNeutrons: string
  goal1DStability: number
  goal1DTuning: number

  autoExciterInterval: number
  autoSupportInterval: number
  autoResonanceInterval: number
  autoHiggsInterval: number
  auto1CInterval: number
  auto1CUnlockNucleons: string
  autoExciterN: string
  autoSupportN: string
  autoRefineN: string
  autoHiggsN: string
}

export interface GameConfig {
  schemaVersion: number
  meta: {
    title: string
    subtitle: string
    version: string
    /** true 表示当前数值为临时联调数据，不是正式策划 */
    temporaryBalance: boolean
  }
  phase0: Phase0Config
  phase1: Phase1Config
  particles: ParticleDef[]
  particleGroups: ParticleGroupDef[]
  phases: PhaseInfo[]
  startingEnergy: string
}

export interface GameSettings {
  autoSave: boolean
  decimals: Decimals
}
