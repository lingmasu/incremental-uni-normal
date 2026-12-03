import Decimal from '../vendor/break_eternity/break_eternity.js'

export type Decimals = 2 | 3 | 4

export const DECIMAL_OPTIONS: readonly Decimals[] = [2, 3, 4]

export interface Settings {
  autoSave: boolean
  decimals: Decimals
}

export type Phase = '0A' | '0B' | '0C' | '0D' | 'complete'

export const PHASES: readonly Phase[] = ['0A', '0B', '0C', '0D', 'complete']

export const PARTICLE_IDS = [
  'darkMatter',
  'up',
  'down',
  'electron',
  'electronNeutrino',
  'photon',
  'charm',
  'strange',
  'muon',
  'muonNeutrino',
  'top',
  'bottom',
  'tau',
  'tauNeutrino',
  'gluon',
  'W',
  'Z',
  'higgs',
] as const

export type ParticleId = (typeof PARTICLE_IDS)[number]

export type ParticleRecord<T> = Record<ParticleId, T>

export interface GameState {
  phase: Phase
  energy: Decimal
  stringModes: number
  gravityUnlocked: boolean
  compressionLevel: number
  inflationLevel: number
  particles: ParticleRecord<Decimal>
  unlockedParticles: ParticleRecord<boolean>
  reheatProgress: Decimal
  stage0CompletedAt: number | null
  lastSaveAt: number
  createdAt: number
  settings: Settings
}

function fillRecord<T>(factory: () => T): ParticleRecord<T> {
  const record = {} as ParticleRecord<T>
  for (const id of PARTICLE_IDS) record[id] = factory()
  return record
}

export function createParticleRecord(): ParticleRecord<Decimal> {
  return fillRecord(() => new Decimal(0))
}

export function createUnlockedRecord(): ParticleRecord<boolean> {
  return fillRecord(() => false)
}

export function createInitialState(now: number = Date.now()): GameState {
  return {
    phase: '0A',
    energy: new Decimal(0),
    stringModes: 0,
    gravityUnlocked: false,
    compressionLevel: 0,
    inflationLevel: 0,
    particles: createParticleRecord(),
    unlockedParticles: createUnlockedRecord(),
    reheatProgress: new Decimal(0),
    stage0CompletedAt: null,
    lastSaveAt: now,
    createdAt: now,
    settings: { autoSave: true, decimals: 2 },
  }
}
