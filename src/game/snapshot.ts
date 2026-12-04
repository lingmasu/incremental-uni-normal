import type {
  Decimals,
  ExciterId,
  ParticleGroupId,
  ParticleId,
  Phase,
  ResonanceId,
  TuningId,
} from '../config'
import { getParticleGroupDef, getPhaseInfo } from '../config'
import { D, formatNumber, type Decimal } from '../utils/bigNumber'
import type { GameEngine, Phase1SupportId } from './engine'
import {
  HEAT_BALANCE_RATIO_BONUS_25,
  RESONANCE_IDS,
  TUNING_MODES,
  getHeavySaturationBonus,
  getPhase1DarkMatterMultiplier,
  getRadiationPressure,
  isPhase1Stage,
} from './phase1'
import {
  getCompletedGroupCount,
  getDarkMatterMultiplier,
  getPhaseProgress,
  getUnlockedParticleCount,
  isGroupCompleted,
} from './phase0'
import type { GameState, Phase1AutomationId } from './types'

export interface StageSnapshot {
  phase: Phase
  label: string
  index: number
  name: string
  subtitle: string
  goalText: string
  currentAmount: string
  goalAmount: string
  progress: number
  reached: boolean
  isFinal: boolean
  nextStageName: string | null
}

export interface ResourceSnapshot {
  id: string
  name: string
  symbol: string
  description: string
  amount: string
  perSecond: string
  detail: string
}

export interface UpgradeSnapshot {
  id: string
  name: string
  description: string
  level: number
  maxLevel: number
  maxed: boolean
  unlocked: boolean
  cost: string
  canBuy: boolean
  reason: string | null
}

export interface TheoryBuyAction {
  action: 'gravity' | 'strongForce' | 'electroweak'
  cost: string
  canBuy: boolean
  label: string
  reason: string | null
}

export interface TheorySnapshot {
  id: 'gravity' | 'strongForce' | 'weakForce' | 'electromagnetic'
  name: string
  unlocked: boolean
  stateText: string
  passive: string
  related: string
  buy: TheoryBuyAction | null
}

export interface ParticleSnapshot {
  id: ParticleId
  name: string
  symbol: string
  effect: string
  unlocked: boolean
  amount: string
  autoRate: string
  cost: string
  canUnlock: boolean
  reason: string | null
}

export interface ParticleGroupSnapshot {
  id: ParticleGroupId
  name: string
  description: string
  state: 'locked' | 'current' | 'completed'
  hidden: boolean
  particles: ParticleSnapshot[]
}

export interface UniverseSnapshot {
  timeDisplay: string
  timeFlowDisplay: string
  scaleDisplay: string
  energyPerSecond: string
  energyPerPlanck: string | null
  reheatProgress: number
  reheatDisplay: string
  darkMatterCount: string
  darkMatterBonus: string
  unlockedCount: number
  totalParticles: string
  completedGroups: number
  totalGroups: number
  gravityUnlocked: boolean
  strongForceUnlocked: boolean
  inflationBought: boolean
  particlesOpen: boolean
  canStartExpansion: boolean
  canCondenseStringMode: boolean
  stringModesRemaining: number
  expansionCost: string
  stringModeCost: string
  currentGroupName: string | null
  eventHint: string | null
}

export interface CompletionSnapshot {
  completed: boolean
  firstGroupName: string | null
  totalParticles: string
  elapsed: string
}

export interface SettingsSnapshot {
  autoSave: boolean
  decimals: Decimals
}

export interface Phase1ExciterSnapshot {
  id: ExciterId
  name: string
  symbol: string
  level: number
  rate: string
  cost: string
  canBuy: boolean
}

export interface Phase1SupportSnapshot {
  id: Phase1SupportId
  name: string
  description: string
  level: number
  maxLevel: number
  maxed: boolean
  unlocked: boolean
  cost: string
  canBuy: boolean
  reason: string | null
}

export interface Phase1ResonanceSnapshot {
  id: ResonanceId
  name: string
  symbol: string
  level: number
  activated: boolean
  refinements: number
  maxRefinements: number
  refineEffect: string
  activationCost: string
  refineCost: string
  canActivate: boolean
  canRefine: boolean
}

export interface Phase1TuningSnapshot {
  id: TuningId
  symbol: string
  name: string
  effect: string
  level: number
  maxLevel: number
  canAllocate: boolean
}

export interface Phase1AutomationSnapshot {
  id: Phase1AutomationId
  name: string
  description: string
  unlocked: boolean
  enabled: boolean
}

export interface Phase1Snapshot {
  active: boolean
  entered: boolean
  canEnter: boolean
  completed: boolean
  automationEnabled: boolean
  n: string
  logTime: string
  timeDisplay: string
  timeFlowDisplay: string
  timeConditionReached: boolean
  timeThresholdDisplay: string | null
  heatBalanceRatio: number
  heatBalanceRatioTarget: number
  heatBalanceMultiplier: string
  heavyBonus: string
  darkMatterBonus: string
  radiationPressure: string
  exciters: Phase1ExciterSnapshot[]
  support: Phase1SupportSnapshot[]
  resonances: Phase1ResonanceSnapshot[]
  activatedResonances: number
  refinements: number
  cooling: {
    unlocked: boolean
    used: number
    max: number
    remaining: number
    perClick: number
    cost: string
    cooldown: number
    canUse: boolean
  }
  preheat: {
    unlocked: boolean
    target: ResonanceId | null
    targetName: string | null
    targetSymbol: string | null
    progress: number
    progressPercent: string
    steps: number
    stepCost: string
    totalCost: string
    cooldown: number
    canSelect: boolean
    canInject: boolean
    completed: boolean
    options: Array<{
      id: ResonanceId
      name: string
      symbol: string
      activationCost: string
      totalCost: string
    }>
  }
  assembly: {
    unlocked: boolean
    totalNucleons: string
    protons: string
    neutrons: string
    confinement: string
    rawStability: string
    effectiveStability: string
    speed: string
    energyCost: string
    netEnergyCost: string
    bindingRefund: string
    weakConversionCost: string
    weakUnlocked: boolean
    canAssembleProton: boolean
    canAssembleNeutron: boolean
    ratioControllerUnlocked: boolean
    ratioControllerEnabled: boolean
    canBuyRatioController: boolean
    ratioControllerCost: string
  }
  tuning: {
    unlocked: boolean
    totalPoints: number
    allocated: number
    available: number
    canReset: boolean
    resetCost: string
    modes: Phase1TuningSnapshot[]
  }
  automation: Phase1AutomationSnapshot[]
}

export interface GameSnapshot {
  stage: StageSnapshot
  resources: ResourceSnapshot[]
  upgrades: UpgradeSnapshot[]
  theory: TheorySnapshot[]
  particleGroups: ParticleGroupSnapshot[]
  universe: UniverseSnapshot
  completion: CompletionSnapshot
  phase1: Phase1Snapshot
  settings: SettingsSnapshot
  meta: {
    title: string
    subtitle: string
    version: string
    temporaryBalance: boolean
    playTime: string
    speed: string
  }
  dev: boolean
}

const PHASE1_SUPPORT_META: Record<
  Phase1SupportId,
  { name: string; description: string }
> = {
  heatBath: { name: '热浴', description: '每级使四条激发线粒子产量 ×1.2。' },
  vacuum: { name: '真空涨落', description: '每级使能量产量 ×1.5。' },
  timeWarp: {
    name: '时间扭敧',
    description: '每级时间流速 ×1.3，并使全局产量 +3%。',
  },
  higgs: { name: '希格斯耦合', description: '每级使四条激发线粒子产量 ×1.8。' },
  electromagnetic: {
    name: '电磁耦合',
    description: '每级使 e/γ 产量 +12%，并按光子库存提供辐射压能量加成。',
  },
  gluonField: {
    name: '胶子场',
    description: '每级 +10% 禁闭度，并提高胶子产量。',
  },
  fluxTube: { name: '流管密度', description: '每级使装配速度 +5%。' },
  assembly: { name: '核子装配', description: '每级使核子装配速度 ×1.5。' },
  bindingRecovery: {
    name: '结合能回收',
    description: '每级返还核子能量成本的 4%，上限 50%。',
  },
  stabilizer: {
    name: '核子稳定场',
    description: '每级 +4% 有效稳定度，并使弱核力转换价格 ×0.8。',
  },
}

const PHASE1_AUTOMATION_META: Array<{
  id: Phase1AutomationId
  name: string
  description: string
}> = [
  { id: 'exciterUp', name: '自动上夸克激发', description: '每 3 秒购买 1 级。' },
  { id: 'exciterDown', name: '自动下夸克激发', description: '每 3 秒购买 1 级。' },
  { id: 'exciterElectron', name: '自动电子激发', description: '每 3 秒购买 1 级。' },
  { id: 'exciterPhoton', name: '自动光子激发', description: '每 3 秒购买 1 级。' },
  { id: 'heatBath', name: '自动热浴', description: '每 5 秒购买 1 级。' },
  { id: 'vacuum', name: '自动真空涨落', description: '每 5 秒购买 1 级。' },
  { id: 'resonanceActivate', name: '自动共振激活', description: '每 8 秒激活 1 个可负担的共振。' },
  { id: 'resonanceRefine', name: '自动共振精炼', description: '每 8 秒精炼最便宜的未满共振。' },
  { id: 'higgs', name: '自动希格斯', description: '每 8 秒购买 1 级希格斯耦合。' },
  { id: 'gluonField', name: '自动胶子场', description: '每 8 秒购买 1 级。' },
  { id: 'fluxTube', name: '自动流管密度', description: '每 8 秒购买 1 级。' },
  { id: 'assembly', name: '自动核子装配升级', description: '每 8 秒购买 1 级装配等级。' },
  { id: 'bindingRecovery', name: '自动结合能回收', description: '每 8 秒购买 1 级。' },
  { id: 'stabilizer', name: '自动稳定场', description: '每 8 秒购买 1 级。' },
  { id: 'assembleProton', name: '自动装配质子', description: '按装配速度持续消耗资源装配质子。' },
  { id: 'assembleNeutron', name: '自动装配中子', description: '按装配速度持续消耗资源装配中子。' },
]

const PHASE1_EXCITER_META: Record<ExciterId, { name: string; symbol: string }> = {
  up: { name: '上夸克激发', symbol: 'u' },
  down: { name: '下夸克激发', symbol: 'd' },
  electron: { name: '电子激发', symbol: 'e⁻' },
  photon: { name: '光子激发', symbol: 'γ' },
}

export function formatDuration(totalSeconds: number): string {
  const total = Math.max(0, Math.floor(totalSeconds))
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  const parts: string[] = []
  if (days > 0) parts.push(`${days} 天`)
  if (hours > 0) parts.push(`${hours} 小时`)
  if (minutes > 0) parts.push(`${minutes} 分`)
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds} 秒`)
  return parts.join(' ')
}

function formatSpeed(speed: number, decimals: number): string {
  return `×${Number.isInteger(speed) ? speed : speed.toFixed(decimals)}`
}

function particleReason(
  reason: ReturnType<GameEngine['getParticleUnlockState']>['reason'],
  state: GameState,
  cost: Decimal,
  f: (value: Decimal | number | string) => string,
): string | null {
  switch (reason) {
    case 'not-reheat':
      return '再加热后开放'
    case 'unlocked':
      return '已解锁'
    case 'not-current-group':
      return '需先完成上一组'
    case 'no-string-mode':
      return '需要 1 个弦模'
    case 'not-enough-energy':
      return `还需 ${f(cost.sub(state.energy))} Eₚ`
    default:
      return null
  }
}

function buildEventHint(engine: GameEngine): string | null {
  const { state, config } = engine
  switch (state.phase) {
    case '0A':
      if (!state.gravityUnlocked) return '先在「理论」页购买引力（5 Eₚ）。'
      if (!engine.canStartExpansion()) return '积累能量以触发宇宙膨胀（50 Eₚ）。'
      return '能量已足够，可以触发宇宙膨胀。'
    case '0B':
      if (state.compressionLevel < config.phase0.curvatureMaxLevel) {
        return '时空曲率每级使时间流速 ×10。'
      }
      return '时空曲率已满级，可在「理论」页购买强核力。'
    case '0C':
      return state.inflationLevel < config.phase0.inflationMaxLevel
        ? '再加热进度开始；购买空间暴胀可加快进度。'
        : '空间暴胀中，宇宙尺度正在扩大。'
    case '0D':
      return '按 G1→G5 依次解锁；每种消耗 1 弦模，解锁后从 0 开始自动产生。'
    case 'complete':
      return '18 种基本粒子已产生，再加热自动完成。粒子库存与能量已保留，自动进入第 1 阶段。'
    case '1A':
      return '积累 u/d/e 使 N 达到 200,000，并让四条激发线的粒子库存比接近 1 以触发热平衡。'
    case '1B':
      return '激活全部 11 种共振并累计精炼 12 次，等待宇宙时间到达 10⁻⁶ 秒。'
    case '1C':
      return '升级胶子场提高禁闭度，装配质子/中子，并在振动谱分配 10 点调律。'
    case '1D':
      return '扩大核子规模，调节质子/中子比例，把有效稳定度与调律点数推到完成线。'
    case 'complete1':
      return '第1阶段已完成。质子、中子与调律加成将带入第2阶段。'
  }
}

export function buildSnapshot(engine: GameEngine, options: { dev: boolean }): GameSnapshot {
  const { config, state } = engine
  const decimals = state.settings.decimals
  const f = (value: Decimal | number | string): string => formatNumber(value, decimals)
  const pct = (value: number): string => `${(value * 100).toFixed(decimals)}%`

  const phaseInfo = getPhaseInfo(config, state.phase) ?? config.phases[0]
  const progress = getPhaseProgress(state, config)
  const phaseIndex = config.phases.findIndex((item) => item.phase === state.phase)
  const nextInfo = config.phases[phaseIndex + 1] ?? null

  const energyPerSecond = engine.getEnergyProduction()
  const timeFlow = engine.getTimeFlow()
  const scale = engine.getCosmicScale()
  const darkMatterMultiplier = getDarkMatterMultiplier(state, config)
  const darkMatterBonusPercent = (darkMatterMultiplier.toNumber() - 1) * 100
  const reheatProgress = engine.getReheatProgress()
  const unlockedCount = getUnlockedParticleCount(state, config)
  const totalParticles = engine.getTotalParticleCount()
  const completedGroups = getCompletedGroupCount(state, config)
  const strongForceUnlocked = engine.getUpgradeLevel('strongForce') > 0
  const autoRate = engine.getParticleAutoProductionRate()
  const phase1Active = isPhase1Stage(state.phase) || state.phase === 'complete1'
  const phase1State = state.phase1

  let currentAmount = ''
  let goalAmount = ''
  if (state.phase === '0A') {
    currentAmount = `${f(state.energy)} Eₚ`
    goalAmount = `${f(config.phase0.expansionCost)} Eₚ`
  } else if (state.phase === '0B') {
    currentAmount = `Lv.${state.compressionLevel}`
    goalAmount = `Lv.${config.phase0.curvatureMaxLevel}`
  } else if (state.phase === '0C') {
    currentAmount = pct(reheatProgress)
    goalAmount = '100%'
  } else if (state.phase === '1A') {
    currentAmount = `N ${f(phase1State.n)}`
    goalAmount = `N ${f(config.phase1.goal1AN)}`
  } else if (state.phase === '1B') {
    currentAmount = `${engine.getPhase1ResonanceCount()} / 11 共振 · ${engine.getPhase1RefinementCount()} 精炼`
    goalAmount = `11 共振 · ${config.phase1.goal1BRefines} 精炼`
  } else if (state.phase === '1C') {
    currentAmount = `${f(engine.getTotalNucleons())} 核子`
    goalAmount = `${f(config.phase1.goal1CNucleons)} 核子`
  } else if (state.phase === '1D' || state.phase === 'complete1') {
    currentAmount = `${f(engine.getTotalNucleons())} 核子`
    goalAmount = `${f(config.phase1.goal1DNucleons)} 核子`
  } else {
    currentAmount = `${unlockedCount} 种`
    goalAmount = `${config.particles.length} 种`
  }

  const resources: ResourceSnapshot[] = [
    {
      id: 'energy',
      name: '能量',
      symbol: 'Eₚ',
      description: '普朗克能量，用于购买升级、凝聚弦模与解锁粒子。',
      amount: f(state.energy),
      perSecond: `+${f(energyPerSecond)} / 秒`,
      detail: state.phase === '0D' ? '' : `+${f(D(config.phase0.energyPerPlanck).mul(darkMatterMultiplier))} / tₚ`,
    },
    {
      id: 'stringModes',
      name: '弦模',
      symbol: 'S',
      description: '只能手动凝聚，用于首次解锁基本粒子；每次凝聚后价格上涨，累计上限 18 个。',
      amount: String(state.stringModes),
      perSecond: strongForceUnlocked ? '手动凝聚' : '未开放',
      detail: strongForceUnlocked
        ? `剩余可凝聚 ${engine.getStringModesRemaining()} / ${config.phase0.stringModeCap}`
        : '',
    },
  ]

  if (phase1Active) {
    resources.push({
      id: 'n',
      name: '物质粒子 N',
      symbol: 'N',
      description: '累计产生的 u/d/e 数量；不统计光子，装配消耗不会扣减 N。',
      amount: f(phase1State.n),
      perSecond: `+${f(
        engine
          .getPhase1LineRate('up')
          .add(engine.getPhase1LineRate('down'))
          .add(engine.getPhase1LineRate('electron')),
      )} / 秒`,
      detail: `能量 ${f(engine.getPhase1EnergyProduction())} Eₚ/秒`,
    })
  }

  const upgrades: UpgradeSnapshot[] = []
  if (state.gravityUnlocked) {
    const cost = engine.getCurvatureCost()
    const maxed = engine.isUpgradeMaxed('curvature')
    upgrades.push({
      id: 'curvature',
      name: '时空曲率',
      description: '每级使时间流速 ×10。',
      level: state.compressionLevel,
      maxLevel: config.phase0.curvatureMaxLevel,
      maxed,
      unlocked: engine.isUpgradeUnlocked('curvature'),
      cost: f(cost),
      canBuy: engine.canBuyUpgrade('curvature'),
      reason: maxed
        ? '已满级'
        : state.phase === '0A'
          ? '进入 0B 后可购买'
          : state.phase !== '0B'
            ? '当前阶段不可购买'
            : state.energy.lt(cost)
              ? `还需 ${f(cost.sub(state.energy))} Eₚ`
              : null,
    })
  }
  if (state.phase === '0C' || state.inflationLevel > 0) {
    const cost = D(config.phase0.inflationCost)
    const maxed = engine.isUpgradeMaxed('inflation')
    upgrades.push({
      id: 'inflation',
      name: '空间暴胀',
      description: '购买后时间流速 ×10³，并加快再加热进度；宇宙尺度在 0C 内扩大到 10²⁶ 倍。',
      level: state.inflationLevel,
      maxLevel: config.phase0.inflationMaxLevel,
      maxed,
      unlocked: engine.isUpgradeUnlocked('inflation'),
      cost: f(cost),
      canBuy: engine.canBuyUpgrade('inflation'),
      reason: maxed
        ? '已购买'
        : state.phase !== '0C'
          ? '进入 0C 后可购买'
          : state.energy.lt(cost)
            ? `还需 ${f(cost.sub(state.energy))} Eₚ`
            : null,
    })
  }

  const gravityCost = D(config.phase0.gravityCost)
  const strongForceCost = D(config.phase0.strongForceCost)
  const electroweakUnlocked = phase1Active && phase1State.electroweakUnlocked
  const electroweakCost = D(config.phase1.electroweakCost)
  const canBuyElectroweak =
    phase1Active && state.phase !== '1A' && state.phase !== 'complete1' && !electroweakUnlocked
  const weakTheoryUnlocked = electroweakUnlocked
  const emTheoryUnlocked = electroweakUnlocked
  const theory: TheorySnapshot[] = [
    {
      id: 'gravity',
      name: '引力',
      unlocked: state.gravityUnlocked,
      stateText: state.gravityUnlocked ? '已点亮' : '未点亮',
      passive: '离线收益效率 +25%（离线按在线产量的 125% 结算）。',
      related: '时空曲率、空间暴胀',
      buy: state.gravityUnlocked
        ? null
        : {
            action: 'gravity',
            cost: f(gravityCost),
            canBuy: engine.canBuyGravity(),
            label: '购买引力',
            reason:
              state.energy.lt(gravityCost)
                ? `还需 ${f(gravityCost.sub(state.energy))} Eₚ`
                : null,
          },
    },
    {
      id: 'strongForce',
      name: '强核力',
      unlocked: strongForceUnlocked,
      stateText: strongForceUnlocked
        ? '已点亮'
        : state.compressionLevel >= config.phase0.strongForceRequiredCurvature
          ? '可购买'
          : `时空曲率 ${config.phase0.strongForceRequiredCurvature} 级后开放`,
      passive: '第 1 阶段核子装配能量成本 -10%。',
      related: '弦模凝聚、暗物质、结合能回收',
      buy:
        !strongForceUnlocked &&
        state.phase === '0B' &&
        state.compressionLevel >= config.phase0.strongForceRequiredCurvature
          ? {
              action: 'strongForce',
              cost: f(strongForceCost),
              canBuy: engine.canBuyStrongForce(),
              label: '购买强核力',
              reason: state.energy.lt(strongForceCost)
                ? `还需 ${f(strongForceCost.sub(state.energy))} Eₚ`
                : null,
            }
          : null,
    },
    {
      id: 'weakForce',
      name: '弱核力',
      unlocked: weakTheoryUnlocked,
      stateText: weakTheoryUnlocked
        ? '已点亮'
        : phase1Active
          ? state.phase === '1A'
            ? '进入 1B 后可购买电弱相变'
            : '购买电弱相变后点亮'
          : '未点亮（第 1 阶段 1B 购买电弱相变后点亮）',
      passive: '弱核力转换价格 -25%（与稳定场乘算）。',
      related: 'W 转换、比例控制器',
      buy: canBuyElectroweak
        ? {
            action: 'electroweak',
            cost: f(electroweakCost),
            canBuy: engine.canBuyElectroweakTransition(),
            label: '购买电弱相变',
            reason: state.energy.lt(electroweakCost)
              ? `还需 ${f(electroweakCost.sub(state.energy))} Eₚ`
              : null,
          }
        : null,
    },
    {
      id: 'electromagnetic',
      name: '电磁力',
      unlocked: emTheoryUnlocked,
      stateText: emTheoryUnlocked
        ? '已点亮'
        : phase1Active
          ? state.phase === '1A'
            ? '进入 1B 后可购买电弱相变'
            : '购买电弱相变后点亮'
          : '未点亮（第 1 阶段 1B 购买电弱相变后点亮）',
      passive: '电子与光子产量 +10%。',
      related: '电磁耦合、辐射压',
      buy: null,
    },
  ]

  const currentGroup = engine.getCurrentGroup()
  const particleGroups: ParticleGroupSnapshot[] = config.particleGroups.map((group) => {
    const completed = isGroupCompleted(state, group)
    const stateLabel: ParticleGroupSnapshot['state'] = phase1Active
      ? 'completed'
      : completed && state.phase !== '0D'
        ? 'completed'
        : completed && state.phase === '0D'
          ? 'completed'
          : currentGroup?.id === group.id && state.phase === '0D'
            ? 'current'
            : 'locked'

    const particles: ParticleSnapshot[] = group.particleIds.map((particleId) => {
      const def = config.particles.find((item) => item.id === particleId)
      if (!def) {
        throw new Error(`粒子配置缺失：${particleId}`)
      }
      const availability = engine.getParticleUnlockState(particleId)
      const autoRateText = phase1Active
        ? `+${f(engine.getPhase1ParticleRate(particleId))} / 秒`
        : availability.unlocked && state.phase === '0D'
          ? `+${f(autoRate)} / 秒`
          : '—'
      return {
        id: particleId,
        name: def.name,
        symbol: def.symbol,
        effect: def.effect,
        unlocked: phase1Active || availability.unlocked,
        amount: f(state.particles[particleId] ?? 0),
        autoRate: autoRateText,
        cost: f(availability.cost),
        canUnlock: phase1Active ? false : availability.canUnlock,
        reason: phase1Active ? '已解锁' : particleReason(availability.reason, state, availability.cost, f),
      }
    })

    return {
      id: group.id,
      name: group.name,
      description: group.description,
      state: stateLabel,
      hidden: !strongForceUnlocked,
      particles,
    }
  })

  const firstCompletedGroup =
    state.stats.firstCompletedGroup === null
      ? null
      : (getParticleGroupDef(
          config,
          state.stats.firstCompletedGroup as ParticleGroupId,
        )?.name ?? state.stats.firstCompletedGroup)

  const completion: CompletionSnapshot = {
    completed: state.phase === 'complete',
    firstGroupName: firstCompletedGroup,
    totalParticles: f(totalParticles),
    elapsed: formatDuration(
      state.stats.phase0CompletedAtSeconds ?? state.stats.playTimeSeconds,
    ),
  }

  const timeThreshold = engine.getTimeThresholdForPhase()
  const phase1Snapshot: Phase1Snapshot = {
    active: phase1Active,
    entered: phase1State.entered,
    canEnter: engine.canEnterPhase1(),
    completed: state.phase === 'complete1',
    automationEnabled: config.phase1.automationEnabled,
    n: f(phase1State.n),
    logTime: phase1State.logTime.toNumber().toFixed(2),
    timeDisplay: `10^(${phase1State.logTime.toNumber().toFixed(2)}) 秒`,
    timeFlowDisplay: `×${engine.getPhase1TimeFlowK().toFixed(4)} 数量级/秒`,
    timeConditionReached: engine.isTimeThresholdReached(),
    timeThresholdDisplay: timeThreshold === null ? null : `10^(${timeThreshold}) 秒`,
    heatBalanceRatio: engine.getPhase1HeatBalanceRatio(),
    heatBalanceRatioTarget: HEAT_BALANCE_RATIO_BONUS_25,
    heatBalanceMultiplier: pct(engine.getPhase1HeatBalanceMultiplier() - 1),
    heavyBonus: pct(getHeavySaturationBonus(state, config)),
    darkMatterBonus: `+${(
      (getPhase1DarkMatterMultiplier(state, config).toNumber() - 1) *
      100
    ).toFixed(decimals)}%`,
    radiationPressure: pct(getRadiationPressure(state, config).toNumber() - 1),
    exciters: (['up', 'down', 'electron', 'photon'] as ExciterId[]).map((id) => {
      const meta = PHASE1_EXCITER_META[id]
      return {
        id,
        name: meta.name,
        symbol: meta.symbol,
        level: phase1State.exciters[id] ?? 0,
        rate: f(engine.getPhase1LineRate(id)),
        cost: f(engine.getPhase1ExciterCost(id)),
        canBuy: engine.canBuyPhase1Exciter(id),
      }
    }),
    support: (
      [
        'heatBath',
        'vacuum',
        'timeWarp',
        'higgs',
        'electromagnetic',
        'gluonField',
        'fluxTube',
        'assembly',
        'bindingRecovery',
        'stabilizer',
      ] as Phase1SupportId[]
    ).map((id) => {
      const meta = PHASE1_SUPPORT_META[id]
      const level = engine.phase1SupportLevel(id)
      const maxLevel = engine.phase1SupportMax(id)
      const maxed = level >= maxLevel
      const unlocked = engine.isPhase1SupportUnlocked(id)
      const cost = engine.getPhase1SupportCost(id)
      return {
        id,
        name: meta.name,
        description: meta.description,
        level,
        maxLevel,
        maxed,
        unlocked,
        cost: f(cost),
        canBuy: engine.canBuyPhase1Support(id),
        reason: !unlocked
          ? '当前阶段未开放'
          : maxed
            ? '已满级'
            : state.energy.lt(cost)
              ? `还需 ${f(cost.sub(state.energy))} Eₚ`
              : null,
      }
    }),
    resonances: (
      [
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
      ] as ResonanceId[]
    ).map((id) => {
      const def = config.particles.find((item) => item.id === id)
      const level = phase1State.resonances[id] ?? 0
      const refineBonusPercent = Number(
        (config.phase1.resonanceRefineBonus * 100).toFixed(2),
      )
      return {
        id,
        name: def?.name ?? id,
        symbol: def?.symbol ?? id,
        level,
        activated: level >= 1,
        refinements: Math.max(0, level - 1),
        maxRefinements: config.phase1.resonanceMaxRefine,
        refineEffect: `每次精炼：全局能量与粒子产量 +${refineBonusPercent}%`,
        activationCost: f(engine.getResonanceActivationCost(id)),
        refineCost: f(engine.getResonanceRefineCost(id)),
        canActivate: engine.canActivateResonance(id),
        canRefine: engine.canRefineResonance(id),
      }
    }),
    activatedResonances: engine.getPhase1ResonanceCount(),
    refinements: engine.getPhase1RefinementCount(),
    cooling: {
      unlocked: state.phase === '1A',
      used: phase1State.vacuumCoolingUsed,
      max: config.phase1.vacuumCoolingMaxOrders,
      remaining: Math.max(
        0,
        config.phase1.vacuumCoolingMaxOrders - phase1State.vacuumCoolingUsed,
      ),
      perClick: config.phase1.vacuumCoolingPerClick,
      cost: f(engine.getVacuumCoolingCost()),
      cooldown: phase1State.vacuumCoolingCooldown,
      canUse: engine.canVacuumCool(),
    },
    preheat: (() => {
      const target = phase1State.preheatTarget
      const targetDef = target
        ? config.particles.find((particle) => particle.id === target)
        : undefined
      const stepIndex = Math.min(
        Math.max(0, config.phase1.preheatSteps - 1),
        Math.round(
          phase1State.preheatProgress * config.phase1.preheatSteps,
        ),
      )
      return {
        unlocked:
          state.phase === '1A' &&
          phase1State.n.gte(config.phase1.preheatUnlockN),
        target,
        targetName: targetDef?.name ?? null,
        targetSymbol: targetDef?.symbol ?? null,
        progress: phase1State.preheatProgress,
        progressPercent: pct(phase1State.preheatProgress),
        steps: config.phase1.preheatSteps,
        stepCost: target ? f(engine.getPreheatStepCost(target, stepIndex)) : '0',
        totalCost: target ? f(engine.getPreheatTotalCost(target)) : '0',
        cooldown: phase1State.preheatCooldown,
        canSelect:
          state.phase === '1A' &&
          phase1State.n.gte(config.phase1.preheatUnlockN) &&
          phase1State.preheatProgress <= 0,
        canInject: engine.canInjectPreheat(),
        completed: phase1State.preheatProgress >= 1,
        options: RESONANCE_IDS.map((id) => {
          const def = config.particles.find((particle) => particle.id === id)
          return {
            id,
            name: def?.name ?? id,
            symbol: def?.symbol ?? id,
            activationCost: f(D(config.phase1.resonanceBaseCost[id])),
            totalCost: f(engine.getPreheatTotalCost(id)),
          }
        }),
      }
    })(),
    assembly: {
      unlocked: state.phase === '1C' || state.phase === '1D' || state.phase === 'complete1',
      totalNucleons: f(engine.getTotalNucleons()),
      protons: f(phase1State.protons),
      neutrons: f(phase1State.neutrons),
      confinement: pct(engine.getConfinement()),
      rawStability: pct(engine.getRawStability()),
      effectiveStability: pct(engine.getEffectiveStability()),
      speed: `${f(engine.getAssemblySpeed())} 次/秒`,
      energyCost: f(engine.getNucleonEnergyCost()),
      netEnergyCost: f(
        engine.getNucleonEnergyCost().mul(1 - engine.getBindingRefundRate()),
      ),
      bindingRefund: pct(engine.getBindingRefundRate()),
      weakConversionCost: f(engine.getWeakConversionCost()),
      weakUnlocked: engine.isWeakForceUnlocked(),
      canAssembleProton: engine.canAssembleNucleon('proton'),
      canAssembleNeutron: engine.canAssembleNucleon('neutron'),
      ratioControllerUnlocked: phase1State.ratioControllerUnlocked,
      ratioControllerEnabled: phase1State.ratioControllerEnabled,
      canBuyRatioController: engine.canBuyRatioController(),
      ratioControllerCost: f(D(config.phase1.ratioControllerCost)),
    },
    tuning: {
      unlocked: engine.isTuningUnlocked(),
      totalPoints: engine.getTuningTotalPoints(),
      allocated: engine.getTuningAllocated(),
      available: engine.getTuningAvailable(),
      canReset: engine.canResetTuning(),
      resetCost: f(D(config.phase1.tuningResetCost)),
      modes: TUNING_MODES.map((mode) => ({
        id: mode.id,
        symbol: mode.symbol,
        name: mode.name,
        effect: mode.effect,
        level: phase1State.tuning[mode.id] ?? 0,
        maxLevel: config.phase1.tuningMaxPerMode,
        canAllocate: engine.canAllocateTuning(mode.id),
      })),
    },
    automation: PHASE1_AUTOMATION_META.map((meta) => ({
      id: meta.id,
      name: meta.name,
      description: meta.description,
      unlocked: engine.isPhase1AutomationUnlocked(meta.id),
      enabled: engine.getPhase1Automation(meta.id),
    })),
  }

  return {
    stage: {
      phase: state.phase,
      label: phaseInfo.label,
      index: phaseInfo.index,
      name: phaseInfo.name,
      subtitle: phaseInfo.subtitle,
      goalText: phaseInfo.goal,
      currentAmount,
      goalAmount,
      progress: progress.ratio,
      reached: progress.reached,
      isFinal: state.phase === 'complete' || state.phase === 'complete1',
      nextStageName:
        state.phase === 'complete' || state.phase === 'complete1'
          ? null
          : (nextInfo?.name ?? null),
    },
    resources,
    upgrades,
    theory,
    particleGroups,
    universe: {
      timeDisplay: `${f(engine.getUniverseTimeSeconds())} 秒`,
      timeFlowDisplay: `${f(timeFlow)} tₚ/秒`,
      scaleDisplay: f(scale),
      energyPerSecond: f(energyPerSecond),
      energyPerPlanck:
        state.phase === '0D' || state.phase === 'complete'
          ? null
          : f(D(config.phase0.energyPerPlanck).mul(darkMatterMultiplier)),
      reheatProgress,
      reheatDisplay: pct(reheatProgress),
      darkMatterCount: f(state.particles.darkMatter ?? 0),
      darkMatterBonus: `+${darkMatterBonusPercent.toFixed(decimals)}%`,
      unlockedCount,
      totalParticles: f(totalParticles),
      completedGroups,
      totalGroups: config.particleGroups.length,
      gravityUnlocked: state.gravityUnlocked,
      strongForceUnlocked,
      inflationBought: state.inflationLevel >= config.phase0.inflationMaxLevel,
      particlesOpen: strongForceUnlocked,
      canStartExpansion: engine.canStartExpansion(),
      canCondenseStringMode: engine.canCondenseStringMode(),
      stringModesRemaining: engine.getStringModesRemaining(),
      expansionCost: f(config.phase0.expansionCost),
      stringModeCost: f(engine.getStringModeCost()),
      currentGroupName: currentGroup?.name ?? null,
      eventHint: buildEventHint(engine),
    },
    completion,
    phase1: phase1Snapshot,
    settings: { autoSave: state.settings.autoSave, decimals },
    meta: {
      title: config.meta.title,
      subtitle: config.meta.subtitle,
      version: config.meta.version,
      temporaryBalance: config.meta.temporaryBalance,
      playTime: formatDuration(state.stats.playTimeSeconds),
      speed: formatSpeed(engine.getSpeedMultiplier(), decimals),
    },
    dev: options.dev,
  }
}
