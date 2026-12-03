import Decimal from '../vendor/break_eternity/break_eternity.js'
import type { ParticleId } from '../game/types'

export interface ParticleGroupDef {
  index: number
  label: string
  name: string
  price: Decimal
  members: readonly ParticleId[]
}

export interface ParticleDef {
  id: ParticleId
  name: string
  symbol: string
  group: number
  effect: string
}

export const STAGE0 = {
  gravityCost: new Decimal(5),
  expansionCost: new Decimal(50),
  curvatureBaseCost: new Decimal(50),
  curvatureGrowth: 6,
  curvatureMax: 8,
  strongForceCost: new Decimal('1e9'),
  inflationCost: new Decimal('1e10'),
  stringModeCost: new Decimal('1e11'),
  stringModeCap: 18,
  reheatDivisor: new Decimal('1.8e11'),
  particleBatch: new Decimal(1000),
  particleRateDivisor: new Decimal('2e12'),
  zeroDEnergyFloor: new Decimal('1e11'),
  darkMatterPerUnit: new Decimal('0.00002'),
  darkMatterCapCount: new Decimal(10000),
  darkMatterCapBonus: new Decimal('0.2'),
} as const

export const PARTICLE_GROUPS: readonly ParticleGroupDef[] = [
  {
    index: 1,
    label: 'G1',
    name: '暗物质',
    price: new Decimal('1e11'),
    members: ['darkMatter'],
  },
  {
    index: 2,
    label: 'G2',
    name: '第一代与光子',
    price: new Decimal('2e11'),
    members: ['up', 'down', 'electron', 'electronNeutrino', 'photon'],
  },
  {
    index: 3,
    label: 'G3',
    name: '第二代',
    price: new Decimal('4e11'),
    members: ['charm', 'strange', 'muon', 'muonNeutrino'],
  },
  {
    index: 4,
    label: 'G4',
    name: '第三代',
    price: new Decimal('8e11'),
    members: ['top', 'bottom', 'tau', 'tauNeutrino'],
  },
  {
    index: 5,
    label: 'G5',
    name: '规范玻色子与希格斯',
    price: new Decimal('1.6e12'),
    members: ['gluon', 'W', 'Z', 'higgs'],
  },
]

export const PARTICLE_DEFS: readonly ParticleDef[] = [
  { id: 'darkMatter', name: '暗物质', symbol: 'χ', group: 1, effect: '每个使全局能量产量 +0.002%，最多 +20%。' },
  { id: 'up', name: '上夸克', symbol: 'u', group: 2, effect: '第1阶段上夸克激发线；装配质子；计入核子总数。' },
  { id: 'down', name: '下夸克', symbol: 'd', group: 2, effect: '第1阶段下夸克激发线；装配中子；计入核子总数。' },
  { id: 'electron', name: '电子', symbol: 'e⁻', group: 2, effect: '第1阶段电子激发线；提供电磁耦合基础。' },
  { id: 'electronNeutrino', name: '电子中微子', symbol: 'νe', group: 2, effect: '共振：全局产量 +0.003%/个；提高离线粒子产量。' },
  { id: 'photon', name: '光子', symbol: 'γ', group: 2, effect: '第1阶段光子激发线；可按比例兑换上/下夸克。' },
  { id: 'charm', name: '粲夸克', symbol: 'c', group: 3, effect: '共振：全局产量 +0.003%/个；解锁时获得 60 秒 u/d 产量。' },
  { id: 'strange', name: '奇异夸克', symbol: 's', group: 3, effect: '共振：全局产量 +0.003%/个；提高结合能返还。' },
  { id: 'muon', name: '缪子', symbol: 'μ', group: 3, effect: '共振：全局产量 +0.003%/个；延长共振爆发。' },
  { id: 'muonNeutrino', name: 'μ中微子', symbol: 'νμ', group: 3, effect: '共振：全局产量 +0.003%/个；提高离线能量收益。' },
  { id: 'top', name: '顶夸克', symbol: 't', group: 4, effect: '共振：全局产量 +0.003%/个；解锁时获得 120 秒 u/d 产量。' },
  { id: 'bottom', name: '底夸克', symbol: 'b', group: 4, effect: '共振：全局产量 +0.003%/个；解锁时获得 60 秒 u/d 产量。' },
  { id: 'tau', name: 'τ子', symbol: 'τ', group: 4, effect: '共振：全局产量 +0.003%/个；解锁时获得 60 秒 e/γ 产量。' },
  { id: 'tauNeutrino', name: 'τ中微子', symbol: 'ντ', group: 4, effect: '共振：全局产量 +0.003%/个；提高离线装配。' },
  { id: 'gluon', name: '胶子', symbol: 'g', group: 5, effect: '第1阶段装配核子；提高胶子场产量。' },
  { id: 'W', name: 'W玻色子', symbol: 'W', group: 5, effect: '第1阶段解锁弱核力转换。' },
  { id: 'Z', name: 'Z玻色子', symbol: 'Z', group: 5, effect: '共振：全局产量 +0.003%/个。' },
  { id: 'higgs', name: '希格斯玻色子', symbol: 'H', group: 5, effect: '希格斯耦合升级线；提高粒子产量。' },
]

export const PARTICLE_DEF_MAP = Object.fromEntries(
  PARTICLE_DEFS.map((def) => [def.id, def]),
) as Record<ParticleId, ParticleDef>

export function groupOfParticle(id: ParticleId): ParticleGroupDef {
  const group = PARTICLE_GROUPS.find((item) => item.members.includes(id))
  if (!group) throw new Error(`未配置的粒子分组：${id}`)
  return group
}
