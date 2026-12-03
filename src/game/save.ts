import { SAVE_VERSION } from '../config/game'
import { Decimal } from '../utils/bignum'
import type { Decimals, GameState, ParticleId, Phase, Settings } from './types'
import { DECIMAL_OPTIONS, PARTICLE_IDS, PHASES, createParticleRecord, createUnlockedRecord } from './types'

export interface SerializedState {
  energy: string
  lastSaveAt: number
  createdAt: number
  settings: Settings
  phase: Phase
  stringModes: number
  gravityUnlocked: boolean
  compressionLevel: number
  inflationLevel: number
  particles: Record<ParticleId, string>
  unlockedParticles: Record<ParticleId, boolean>
  reheatProgress: string
  stage0CompletedAt: number | null
}

export interface SaveFile {
  version: number
  savedAt: number
  checksum: string
  state: SerializedState
}

export type DecodeResult =
  | { ok: true; state: GameState; savedAt: number; repaired: boolean }
  | { ok: false; error: string }

export function serializeState(state: GameState): SerializedState {
  const particles = {} as Record<ParticleId, string>
  const unlockedParticles = {} as Record<ParticleId, boolean>
  for (const id of PARTICLE_IDS) {
    particles[id] = state.particles[id].toString()
    unlockedParticles[id] = state.unlockedParticles[id]
  }

  return {
    energy: state.energy.toString(),
    lastSaveAt: state.lastSaveAt,
    createdAt: state.createdAt,
    settings: { autoSave: state.settings.autoSave, decimals: state.settings.decimals },
    phase: state.phase,
    stringModes: state.stringModes,
    gravityUnlocked: state.gravityUnlocked,
    compressionLevel: state.compressionLevel,
    inflationLevel: state.inflationLevel,
    particles,
    unlockedParticles,
    reheatProgress: state.reheatProgress.toString(),
    stage0CompletedAt: state.stage0CompletedAt,
  }
}

function statePayload(source: {
  energy: unknown
  lastSaveAt: unknown
  createdAt: unknown
  settings: unknown
  phase: unknown
  stringModes: unknown
  gravityUnlocked: unknown
  compressionLevel: unknown
  inflationLevel: unknown
  particles: unknown
  unlockedParticles: unknown
  reheatProgress: unknown
  stage0CompletedAt: unknown
}): string {
  const settings = isRecord(source.settings) ? source.settings : {}
  const particles = isRecord(source.particles) ? source.particles : {}
  const unlocked = isRecord(source.unlockedParticles) ? source.unlockedParticles : {}
  const particleValues: Record<string, unknown> = {}
  const unlockedValues: Record<string, unknown> = {}
  for (const id of PARTICLE_IDS) {
    particleValues[id] = particles[id]
    unlockedValues[id] = unlocked[id]
  }
  return JSON.stringify({
    energy: source.energy,
    lastSaveAt: source.lastSaveAt,
    createdAt: source.createdAt,
    settings: { autoSave: settings.autoSave, decimals: settings.decimals },
    phase: source.phase,
    stringModes: source.stringModes,
    gravityUnlocked: source.gravityUnlocked,
    compressionLevel: source.compressionLevel,
    inflationLevel: source.inflationLevel,
    particles: particleValues,
    unlockedParticles: unlockedValues,
    reheatProgress: source.reheatProgress,
    stage0CompletedAt: source.stage0CompletedAt,
  })
}

export function checksum(text: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function createSaveFile(state: GameState, now: number = Date.now()): SaveFile {
  const serialized = serializeState(state)
  return {
    version: SAVE_VERSION,
    savedAt: now,
    checksum: checksum(statePayload(serialized)),
    state: serialized,
  }
}

export function encodeSave(file: SaveFile): string {
  return JSON.stringify(file)
}

function parseDecimal(value: unknown): Decimal | null {
  if (typeof value !== 'string' || value.trim() === '') return null
  const parsed = new Decimal(value)
  return parsed.isFinite() ? parsed : null
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.floor(value)))
}

export function decodeSave(text: string, now: number = Date.now()): DecodeResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: '存档不是合法 JSON' }
  }
  if (!isRecord(parsed)) return { ok: false, error: '存档结构无效' }
  if (parsed.version !== SAVE_VERSION) {
    return { ok: false, error: `存档版本不兼容（${String(parsed.version)}，当前 ${SAVE_VERSION}）` }
  }
  if (!isRecord(parsed.state)) return { ok: false, error: '存档缺少 state' }
  const raw = parsed.state

  if (typeof raw.energy !== 'string') return { ok: false, error: '能量字段无效' }
  let energy = new Decimal(raw.energy)
  if (!energy.isFinite() || energy.lt(0)) return { ok: false, error: '能量数值无效' }

  if (typeof raw.lastSaveAt !== 'number' || !Number.isFinite(raw.lastSaveAt) || raw.lastSaveAt <= 0) {
    return { ok: false, error: '保存时间无效' }
  }

  if (
    typeof parsed.checksum !== 'string' ||
    parsed.checksum !==
      checksum(
        statePayload({
          energy: raw.energy,
          lastSaveAt: raw.lastSaveAt,
          createdAt: raw.createdAt,
          settings: raw.settings,
          phase: raw.phase,
          stringModes: raw.stringModes,
          gravityUnlocked: raw.gravityUnlocked,
          compressionLevel: raw.compressionLevel,
          inflationLevel: raw.inflationLevel,
          particles: raw.particles,
          unlockedParticles: raw.unlockedParticles,
          reheatProgress: raw.reheatProgress,
          stage0CompletedAt: raw.stage0CompletedAt,
        }),
      )
  ) {
    return { ok: false, error: '存档校验和不匹配，文件可能被修改或损坏' }
  }

  let repaired = false
  const mark = <T>(value: T): T => {
    repaired = true
    return value
  }

  const rawSettings = isRecord(raw.settings) ? raw.settings : {}
  const autoSave = typeof rawSettings.autoSave === 'boolean' ? rawSettings.autoSave : mark(true)
  const decimals: Decimals = DECIMAL_OPTIONS.includes(rawSettings.decimals as Decimals)
    ? (rawSettings.decimals as Decimals)
    : mark(2)

  const phase: Phase = PHASES.includes(raw.phase as Phase) ? (raw.phase as Phase) : mark('0A')

  let gravityUnlocked = raw.gravityUnlocked === true
  let compressionLevel = clampInt(raw.compressionLevel, 0, 8, 0)
  let inflationLevel = clampInt(raw.inflationLevel, 0, 1, 0)
  let stringModes = clampInt(raw.stringModes, 0, 18, 0)
  let reheat = parseDecimal(raw.reheatProgress) ?? mark(new Decimal(0))
  if (reheat.lt(0)) reheat = mark(new Decimal(0))
  if (reheat.gt(1)) reheat = mark(new Decimal(1))

  const rawParticles = isRecord(raw.particles) ? raw.particles : {}
  const rawUnlocked = isRecord(raw.unlockedParticles) ? raw.unlockedParticles : {}
  const particles = createParticleRecord()
  const unlockedParticles = createUnlockedRecord()
  for (const id of PARTICLE_IDS) {
    const value = parseDecimal(rawParticles[id])
    if (!value || value.lt(0)) {
      particles[id] = new Decimal(0)
      repaired = true
    } else {
      particles[id] = value
    }
    unlockedParticles[id] = rawUnlocked[id] === true
    if (unlockedParticles[id] && particles[id].lt(1000)) {
      particles[id] = mark(new Decimal(1000))
    }
  }

  let unlocked = 0
  for (const id of PARTICLE_IDS) if (unlockedParticles[id]) unlocked += 1
  if (stringModes + unlocked > 18) {
    stringModes = mark(Math.max(0, 18 - unlocked))
  }

  if (phase !== '0A' && !gravityUnlocked) {
    gravityUnlocked = mark(true)
  }
  if (phase !== '0A' && phase !== '0B' && compressionLevel < 8) {
    compressionLevel = mark(8)
  }
  if (phase === '0D' && reheat.lt(1)) {
    reheat = mark(new Decimal(1))
  }
  let stage0CompletedAt: number | null =
    typeof raw.stage0CompletedAt === 'number' &&
    Number.isFinite(raw.stage0CompletedAt) &&
    raw.stage0CompletedAt > 0
      ? raw.stage0CompletedAt
      : null
  if (phase === 'complete' && stage0CompletedAt === null) {
    stage0CompletedAt = mark(raw.lastSaveAt)
  }
  if (phase !== 'complete' && stage0CompletedAt !== null) {
    stage0CompletedAt = mark(null)
  }
  if (phase === 'complete' && !energy.eq(0)) {
    energy = mark(new Decimal(0))
  }

  const createdAt =
    typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) && raw.createdAt > 0
      ? raw.createdAt
      : mark(raw.lastSaveAt)
  const savedAt =
    typeof parsed.savedAt === 'number' && Number.isFinite(parsed.savedAt) ? parsed.savedAt : now

  return {
    ok: true,
    savedAt,
    repaired,
    state: {
      phase,
      energy,
      stringModes,
      gravityUnlocked,
      compressionLevel,
      inflationLevel,
      particles,
      unlockedParticles,
      reheatProgress: reheat,
      stage0CompletedAt,
      lastSaveAt: raw.lastSaveAt,
      createdAt,
      settings: { autoSave, decimals },
    },
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
