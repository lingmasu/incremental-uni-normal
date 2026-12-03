import type { Decimals, ParticleGroupId, ParticleId, Phase } from '../config'
import { getParticleGroupDef, getPhaseInfo } from '../config'
import { D, formatNumber, log10Number, type Decimal } from '../utils/bigNumber'
import type { GameEngine } from './engine'
import {
  getCompletedGroupCount,
  getDarkMatterMultiplier,
  getPhaseProgress,
  getUnlockedParticleCount,
  isGroupCompleted,
} from './phase0'
import type { GameState } from './types'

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
  action: 'gravity' | 'strongForce'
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

export interface VisualSnapshot {
  phase: Phase
  particleCount: number
  energyIntensity: number
}

export interface GameSnapshot {
  stage: StageSnapshot
  resources: ResourceSnapshot[]
  upgrades: UpgradeSnapshot[]
  theory: TheorySnapshot[]
  particleGroups: ParticleGroupSnapshot[]
  universe: UniverseSnapshot
  completion: CompletionSnapshot
  settings: SettingsSnapshot
  meta: {
    title: string
    subtitle: string
    version: string
    temporaryBalance: boolean
    playTime: string
    speed: string
  }
  visual: VisualSnapshot
  dev: boolean
}

function clamp(value: number, minValue: number, maxValue: number): number {
  if (Number.isNaN(value)) return minValue
  return Math.min(maxValue, Math.max(minValue, value))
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
        return '时空曲率每级使时间流速与能量产量 ×10。'
      }
      return '时空曲率已满级，可在「理论」页购买强核力。'
    case '0C':
      return state.inflationLevel < config.phase0.inflationMaxLevel
        ? '再加热进度开始；购买空间暴胀可加快进度。'
        : '空间暴胀中，宇宙尺度正在扩大。'
    case '0D':
      return '按 G1→G5 依次解锁；每种消耗 1 弦模并立即获得 1,000 个。'
    case 'complete':
      return '18 种基本粒子已产生，再加热自动完成。粒子库存已保存，等待第 1 阶段。'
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
      description: '只能手动凝聚，用于首次解锁基本粒子；累计上限 18 个。',
      amount: String(state.stringModes),
      perSecond: strongForceUnlocked ? '手动凝聚' : '未开放',
      detail: strongForceUnlocked
        ? `剩余可凝聚 ${engine.getStringModesRemaining()} / ${config.phase0.stringModeCap}`
        : '',
    },
  ]

  const upgrades: UpgradeSnapshot[] = []
  if (state.gravityUnlocked) {
    const cost = engine.getCurvatureCost()
    const maxed = engine.isUpgradeMaxed('curvature')
    upgrades.push({
      id: 'curvature',
      name: '时空曲率',
      description: '每级使时间流速与能量产量 ×10。',
      level: state.compressionLevel,
      maxLevel: config.phase0.curvatureMaxLevel,
      maxed,
      unlocked: engine.isUpgradeUnlocked('curvature'),
      cost: f(cost),
      canBuy: engine.canBuyUpgrade('curvature'),
      reason: maxed
        ? '已满级'
        : state.phase !== '0B'
          ? '进入 0B 后可购买'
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
        : state.energy.lt(cost)
          ? `还需 ${f(cost.sub(state.energy))} Eₚ`
          : null,
    })
  }

  const gravityCost = D(config.phase0.gravityCost)
  const strongForceCost = D(config.phase0.strongForceCost)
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
      unlocked: false,
      stateText: '未点亮（第 1 阶段 1B 弱电对称破缺后点亮）',
      passive: '弱核力转换价格 -25%（与稳定场乘算）。',
      related: 'W 转换、比例控制器',
      buy: null,
    },
    {
      id: 'electromagnetic',
      name: '电磁力',
      unlocked: false,
      stateText: '未点亮（第 1 阶段 1B 弱电对称破缺后点亮）',
      passive: '电子与光子产量 +10%。',
      related: '电磁耦合、辐射压',
      buy: null,
    },
  ]

  const currentGroup = engine.getCurrentGroup()
  const particleGroups: ParticleGroupSnapshot[] = config.particleGroups.map((group) => {
    const completed = isGroupCompleted(state, group)
    const stateLabel: ParticleGroupSnapshot['state'] =
      completed && state.phase !== '0D'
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
      return {
        id: particleId,
        name: def.name,
        symbol: def.symbol,
        effect: def.effect,
        unlocked: availability.unlocked,
        amount: f(state.particles[particleId] ?? 0),
        autoRate: availability.unlocked && state.phase === '0D' ? `+${f(autoRate)} / 秒` : '—',
        cost: f(availability.cost),
        canUnlock: availability.canUnlock,
        reason: particleReason(availability.reason, state, availability.cost, f),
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

  const energyLog = log10Number(state.energy.add(1))
  const particleLog = log10Number(totalParticles.add(1))
  const visual: VisualSnapshot = {
    phase: state.phase,
    particleCount: particleLog < 0 ? 0 : Math.min(48, Math.floor(particleLog * 4) + 4),
    energyIntensity: clamp(energyLog / 14, 0, 1),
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
      isFinal: state.phase === 'complete',
      nextStageName: state.phase === 'complete' ? null : (nextInfo?.name ?? null),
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
      stringModeCost: f(config.phase0.stringModeCost),
      currentGroupName: currentGroup?.name ?? null,
      eventHint: buildEventHint(engine),
    },
    completion,
    settings: { autoSave: state.settings.autoSave, decimals },
    meta: {
      title: config.meta.title,
      subtitle: config.meta.subtitle,
      version: config.meta.version,
      temporaryBalance: config.meta.temporaryBalance,
      playTime: formatDuration(state.stats.playTimeSeconds),
      speed: formatSpeed(engine.getSpeedMultiplier(), decimals),
    },
    visual,
    dev: options.dev,
  }
}
