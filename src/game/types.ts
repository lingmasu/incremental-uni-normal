import type {
  ExciterId,
  GameSettings,
  ParticleId,
  Phase,
  ResonanceId,
  TuningId,
} from '../config'
import type { Decimal } from '../utils/bigNumber'

export interface GameStats {
  playTimeSeconds: number
  /** 首个完成全部粒子的组，用于结算展示 */
  firstCompletedGroup: string | null
  /** 第0阶段完成时的游玩时间（秒） */
  phase0CompletedAtSeconds: number | null
  /** 第1阶段完成时的游玩时间（秒） */
  phase1CompletedAtSeconds: number | null
}

export type Phase1AutomationId =
  | 'exciterUp'
  | 'exciterDown'
  | 'exciterElectron'
  | 'exciterPhoton'
  | 'heatBath'
  | 'vacuum'
  | 'resonanceActivate'
  | 'resonanceRefine'
  | 'higgs'
  | 'gluonField'
  | 'fluxTube'
  | 'assembly'
  | 'bindingRecovery'
  | 'stabilizer'
  | 'assembleProton'
  | 'assembleNeutron'

export interface Phase1State {
  /** 是否已正式进入第1阶段（第0阶段完成后自动切换） */
  entered: boolean
  /** 宇宙时间，存 log10(秒)，从 -32 开始连续流动 */
  logTime: Decimal
  /** 累计 N：只累计 u/d/e 的产量，不扣减装配消耗 */
  n: Decimal
  /** 1A 真空冷却已推进的宇宙时间数量级 */
  vacuumCoolingUsed: number
  /** 真空冷却剩余秒数 */
  vacuumCoolingCooldown: number
  /** 弱电预热目标；null 表示尚未选择 */
  preheatTarget: ResonanceId | null
  /** 弱电预热进度 0～1 */
  preheatProgress: number
  /** 弱电预热注入剩余冷却秒数 */
  preheatCooldown: number
  /** 是否已购买“电弱相变”；购买后解锁弱核力与电磁力 */
  electroweakUnlocked: boolean
  exciters: Record<ExciterId, number>
  heatBathLevel: number
  vacuumLevel: number
  timeWarpLevel: number
  higgsLevel: number
  electromagneticLevel: number
  /** 11 种共振等级：0 未激活，1 激活，2～5 为精炼 1～4 次 */
  resonances: Record<ResonanceId, number>
  gluonFieldLevel: number
  fluxTubeLevel: number
  assemblyLevel: number
  bindingRecoveryLevel: number
  stabilizerLevel: number
  ratioControllerUnlocked: boolean
  ratioControllerEnabled: boolean
  protons: Decimal
  neutrons: Decimal
  /** 1C 期间累计装配的核子数，用于 1C 调律点（进入 1D 后冻结） */
  nucleonsAssembled1C: Decimal
  tuning: Record<TuningId, number>
  automation: Record<Phase1AutomationId, boolean>
  automationTimers: Record<Phase1AutomationId, number>
  assemblyProgress: { proton: number; neutron: number }
  ratioControllerTimer: number
}

export interface GameState {
  phase: Phase
  energy: Decimal
  /** 宇宙时间（秒）：按时间流速 v 实时累积，只用于显示 */
  universeTime: Decimal
  /** 当前持有的弦模数量（整数） */
  stringModes: number
  gravityUnlocked: boolean
  /** 时空曲率等级 0～8 */
  compressionLevel: number
  /** 空间暴胀等级 0～1 */
  inflationLevel: number
  /** 0C 再加热进度 0～1 */
  reheatProgress: Decimal
  particles: Record<ParticleId, Decimal>
  unlockedParticles: Record<ParticleId, boolean>
  phase1: Phase1State
  stats: GameStats
  settings: GameSettings
}
