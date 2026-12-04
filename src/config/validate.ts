import { D, isDecimalText } from '../utils/bigNumber'
import { isDecimals, isParticleId, isPhase } from './index'
import type { GameConfig } from './types'

/** 校验数值为非负有限数；字符串必须符合大数十进制白名单，避免非法文本被静默解析为 0。 */
function checkNonNegative(label: string, value: string | number): string | null {
  if (typeof value === 'string' && !isDecimalText(value)) return `${label} 必须是有效数值`
  const parsed = D(value)
  if (parsed.isNan() || !parsed.isFinite()) return `${label} 必须是有效数值`
  if (parsed.lt(0)) return `${label} 不能为负数`
  return null
}

function checkPositive(label: string, value: string | number): string | null {
  const error = checkNonNegative(label, value)
  if (error) return error
  if (D(value).lte(0)) return `${label} 必须为正数`
  return null
}

function checkPositiveInteger(label: string, value: number): string | null {
  if (!Number.isInteger(value) || value <= 0) return `${label} 必须是正整数`
  return null
}

/**
 * 启动期配置校验：拦截非法的粒子表、分组引用、阶段顺序与数值参数，
 * 避免运行期出现负数资源、无限产量或静默回退。
 */
export function validateConfig(config: GameConfig): string[] {
  const errors: string[] = []

  if (!Number.isInteger(config.schemaVersion) || config.schemaVersion < 1) {
    errors.push('schemaVersion 必须是正整数')
  }

  const particleIds = new Set<string>()
  for (const particle of config.particles) {
    if (particle.id.trim() === '') errors.push('粒子 id 不能为空')
    if (particleIds.has(particle.id)) errors.push(`粒子 id 重复：${particle.id}`)
    particleIds.add(particle.id)
    if (particle.name.trim() === '') errors.push(`粒子 ${particle.id} 的名称不能为空`)
    if (particle.effect.trim() === '') errors.push(`粒子 ${particle.id} 的效果说明不能为空`)
    const costError = checkPositive(`粒子 ${particle.id} 的解锁价格`, particle.unlockCost)
    if (costError) errors.push(costError)
  }

  const groupIds = new Set<string>()
  const assigned = new Set<string>()
  for (const group of config.particleGroups) {
    if (groupIds.has(group.id)) errors.push(`粒子组 id 重复：${group.id}`)
    groupIds.add(group.id)
    if (group.particleIds.length === 0) errors.push(`粒子组 ${group.id} 不能为空`)
    for (const particleId of group.particleIds) {
      if (!particleIds.has(particleId)) {
        errors.push(`粒子组 ${group.id} 引用了不存在的粒子：${particleId}`)
      }
      if (assigned.has(particleId)) {
        errors.push(`粒子 ${particleId} 被重复分配到多个组`)
      }
      assigned.add(particleId)
    }
  }
  for (const particle of config.particles) {
    if (!assigned.has(particle.id)) errors.push(`粒子 ${particle.id} 未分配到任何组`)
    if (!groupIds.has(particle.group)) {
      errors.push(`粒子 ${particle.id} 的分组不存在：${particle.group}`)
    }
  }

  const phases = new Set<string>()
  for (const info of config.phases) {
    if (!isPhase(info.phase)) errors.push(`未知阶段：${info.phase}`)
    if (phases.has(info.phase)) errors.push(`阶段重复：${info.phase}`)
    phases.add(info.phase)
    if (!Number.isInteger(info.index) || info.index <= 0) {
      errors.push(`阶段 ${info.phase} 的序号必须是正整数`)
    }
    if (info.name.trim() === '') errors.push(`阶段 ${info.phase} 的名称不能为空`)
    if (info.goal.trim() === '') errors.push(`阶段 ${info.phase} 的目标不能为空`)
  }
  for (const phase of [
    '0A',
    '0B',
    '0C',
    '0D',
    'complete',
    '1A',
    '1B',
    '1C',
    '1D',
    'complete1',
  ] as const) {
    if (!phases.has(phase)) errors.push(`缺少阶段定义：${phase}`)
  }

  const startError = checkNonNegative('起始能量', config.startingEnergy)
  if (startError) errors.push(startError)

  const p0 = config.phase0
  const numericFields: Array<[string, string | number]> = [
    ['每普朗克能量', p0.energyPerPlanck],
    ['基础时间流速', p0.baseTimeFlow],
    ['普朗克时间换算', p0.planckTimeSeconds],
    ['引力价格', p0.gravityCost],
    ['宇宙膨胀价格', p0.expansionCost],
    ['时空曲率基础价格', p0.curvatureBaseCost],
    ['强核力价格', p0.strongForceCost],
    ['空间暴胀价格', p0.inflationCost],
    ['弦模价格', p0.stringModeCost],
    ['粒子解锁批次', p0.particleUnlockBatch],
    ['再加热完成粒子数', p0.particleCompletionBatch],
    ['粒子自动产生除数', p0.particleAutoProductionDivisor],
    ['再加热进度除数', p0.reheatRateDivisor],
  ]
  for (const [label, value] of numericFields) {
    const error = checkPositive(label, value)
    if (error) errors.push(error)
  }

  const integerFields: Array<[string, number]> = [
    ['时空曲率价格倍率', p0.curvatureCostGrowth],
    ['时空曲率最大等级', p0.curvatureMaxLevel],
    ['强核力所需时空曲率等级', p0.strongForceRequiredCurvature],
    ['空间暴胀最大等级', p0.inflationMaxLevel],
    ['空间暴胀流速倍率', p0.inflationFlowMultiplier],
    ['弦模累计上限', p0.stringModeCap],
    ['暗物质加成数量上限', p0.darkMatterBonusCapUnits],
  ]
  for (const [label, value] of integerFields) {
    const error = checkPositiveInteger(label, value)
    if (error) errors.push(error)
  }

  if (p0.curvatureCostGrowth < 1) errors.push('时空曲率价格倍率必须 >= 1')
  if (p0.strongForceRequiredCurvature > p0.curvatureMaxLevel) {
    errors.push('强核力所需时空曲率等级不能超过时空曲率最大等级')
  }
  if (p0.inflationFlowMultiplier < 1) errors.push('空间暴胀流速倍率必须 >= 1')
  if (!Number.isFinite(p0.stringModeCostGrowth) || p0.stringModeCostGrowth <= 1) {
    errors.push('弦模价格增长倍率必须 > 1')
  }
  if (p0.darkMatterBonusPerUnit < 0 || p0.darkMatterBonusPerUnit > 1) {
    errors.push('暗物质单位加成必须在 0～1 之间')
  }
  if (p0.offlineGravityMultiplier < 1) errors.push('引力离线倍率必须 >= 1')

  const p1 = config.phase1
  if (typeof p1.automationEnabled !== 'boolean') {
    errors.push('第1阶段自动化开关必须为布尔值')
  }
  const p1NumericFields: Array<[string, string | number]> = [
    ['第1阶段基础能量产量', p1.baseEnergyPerSecond],
    ['N 能量除数', p1.nEnergyDivisor],
    ['N 能量上限', p1.nEnergyCap],
    ['重粒子饱和半程', p1.heavySaturationHalf],
    ['重粒子自动产生除数', p1.heavyAutoDivisor],
    ['激发线基础价格', p1.exciterBaseCost],
    ['激发线基础产量', p1.exciterBaseProduction],
    ['热浴基础价格', p1.heatBathBaseCost],
    ['真空涨落基础价格', p1.vacuumBaseCost],
    ['时间扭敧基础价格', p1.timeWarpBaseCost],
    ['电弱相变价格', p1.electroweakCost],
    ['希格斯基础价格', p1.higgsBaseCost],
    ['电磁耦合基础价格', p1.electromagneticBaseCost],
    ['胶子场基础价格', p1.gluonFieldBaseCost],
    ['流管密度基础价格', p1.fluxTubeBaseCost],
    ['核子装配基础价格', p1.assemblyBaseCost],
    ['结合能回收基础价格', p1.bindingBaseCost],
    ['核子能量成本', p1.nucleonEnergyCost],
    ['稳定场基础价格', p1.stabilizerBaseCost],
    ['弱核力转换基础价格', p1.weakConversionBaseCost],
    ['比例控制器价格', p1.ratioControllerCost],
    ['调律重置价格', p1.tuningResetCost],
    ['真空冷却单次推进', p1.vacuumCoolingPerClick],
    ['真空冷却消耗秒数', p1.vacuumCoolingEnergySeconds],
    ['真空冷却冷却时间', p1.vacuumCoolingCooldown],
    ['弱电预热解锁 N', p1.preheatUnlockN],
    ['弱电预热冷却时间', p1.preheatCooldown],
    ['自动激发器解锁 N', p1.autoExciterN],
    ['自动热浴解锁 N', p1.autoSupportN],
    ['1A 目标 N', p1.goal1AN],
    ['1C 目标核子', p1.goal1CNucleons],
    ['1D 目标核子', p1.goal1DNucleons],
    ['1D 目标质子', p1.goal1DProtons],
    ['1D 目标中子', p1.goal1DNeutrons],
  ]
  for (const [label, value] of p1NumericFields) {
    const error = checkPositive(label, value)
    if (error) errors.push(error)
  }

  const p1IntegerFields: Array<[string, number]> = [
    ['热浴最大等级', p1.heatBathMaxLevel],
    ['真空涨落最大等级', p1.vacuumMaxLevel],
    ['时间扭敧最大等级', p1.timeWarpMaxLevel],
    ['希格斯最大等级', p1.higgsMaxLevel],
    ['电磁耦合最大等级', p1.electromagneticMaxLevel],
    ['共振精炼上限', p1.resonanceMaxRefine],
    ['胶子场最大等级', p1.gluonFieldMaxLevel],
    ['流管密度最大等级', p1.fluxTubeMaxLevel],
    ['核子装配最大等级', p1.assemblyMaxLevel],
    ['结合能回收最大等级', p1.bindingMaxLevel],
    ['稳定场最大等级', p1.stabilizerMaxLevel],
    ['调律单模式上限', p1.tuningMaxPerMode],
    ['真空冷却最大数量级', p1.vacuumCoolingMaxOrders],
    ['弱电预热注入次数', p1.preheatSteps],
    ['1B 目标精炼数', p1.goal1BRefines],
  ]
  for (const [label, value] of p1IntegerFields) {
    const error = checkPositiveInteger(label, value)
    if (error) errors.push(error)
  }

  if (!Number.isFinite(p1.preheatCostRatio) || p1.preheatCostRatio <= 0 || p1.preheatCostRatio >= 1) {
    errors.push('弱电预热成本比例必须在 0～1 之间')
  }
  if (!Number.isFinite(p1.preheatCostGrowth) || p1.preheatCostGrowth <= 1) {
    errors.push('弱电预热成本增长倍率必须大于 1')
  }
  if (!Number.isFinite(p1.particleProductionMultiplier) || p1.particleProductionMultiplier <= 0) {
    errors.push('粒子生产倍率必须为正数')
  }

  for (const [label, value] of Object.entries(p1.resonanceBaseCost)) {
    const error = checkPositive(`共振 ${label} 基础价格`, value)
    if (error) errors.push(error)
  }
  for (const [phase, value] of Object.entries(p1.timeFlowK)) {
    const error = checkPositive(`第1阶段 ${phase} 时间流速系数`, value)
    if (error) errors.push(error)
  }
  for (const [phase, value] of Object.entries(p1.timeWarpUnlock)) {
    if (!Number.isInteger(value) || value < 0 || value > p1.timeWarpMaxLevel) {
      errors.push(`第1阶段 ${phase} 时间扭敧解锁等级非法`)
    }
  }

  return errors
}

export function isValidParticleReference(config: GameConfig, id: string): boolean {
  return isParticleId(config, id)
}

export function isValidDecimals(value: unknown): boolean {
  return isDecimals(value)
}
