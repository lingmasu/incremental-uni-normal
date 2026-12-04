import type { Phase0Config, PhaseInfo } from './types'

/**
 * 第0阶段占位数值（设计文档§六），非最终平衡结果。
 * 调平衡时优先改这里，流程代码不应写死价格。
 */
export const PHASE0_CONFIG: Phase0Config = {
  energyPerPlanck: '10',
  baseTimeFlow: '0.1',
  planckTimeSeconds: '5.391247e-44',
  gravityCost: '5',
  expansionCost: '50',
  curvatureBaseCost: '50',
  curvatureCostGrowth: 6,
  curvatureMaxLevel: 8,
  strongForceCost: '1e9',
  strongForceRequiredCurvature: 8,
  inflationCost: '1e10',
  inflationMaxLevel: 1,
  inflationFlowMultiplier: 1000,
  stringModeCost: '1e11',
  stringModeCostGrowth: 1.15,
  stringModeCap: 18,
  particleUnlockBatch: '1000',
  particleCompletionBatch: '10000',
  particleAutoProductionDivisor: '2e12',
  reheatRateDivisor: '1.8e11',
  darkMatterBonusPerUnit: 0.00002,
  darkMatterBonusCapUnits: 10000,
  offlineGravityMultiplier: 1.25,
}

export const PHASES: PhaseInfo[] = [
  {
    phase: '0A',
    label: '0A',
    index: 1,
    name: '奇点／普朗克时期',
    subtitle: '观察真空涨落，积累最初能量',
    goal: '购买引力，再触发宇宙膨胀。',
  },
  {
    phase: '0B',
    label: '0B',
    index: 2,
    name: '膨胀启动',
    subtitle: '加速宇宙时间',
    goal: '将时空曲率提升到 8 级，然后在理论页购买强核力。',
  },
  {
    phase: '0C',
    label: '0C',
    index: 3,
    name: '空间暴胀',
    subtitle: '购买空间暴胀，准备再加热',
    goal: '购买空间暴胀，将再加热进度推进到 100%。',
  },
  {
    phase: '0D',
    label: '0D',
    index: 4,
    name: '再加热',
    subtitle: '在基本粒子界面产生全部基本粒子',
    goal: '按 G1→G5 解锁全部 18 种基本粒子，每种至少 10,000 个。',
  },
  {
    phase: 'complete',
    label: '完成',
    index: 5,
    name: '再加热完成',
    subtitle: '18 种基本粒子已产生',
    goal: '第0阶段完成；粒子库存已保存，等待第1阶段。',
  },
]

/** 开发者跳阶段与旧存档迁移使用的宇宙时间展示值，不参与产量结算 */
export const UNIVERSE_TIME_SECONDS = {
  planck: '1e-44',
  expansion: '1e-43',
  strongForce: '1e-36',
  reheat: '1e-32',
} as const
