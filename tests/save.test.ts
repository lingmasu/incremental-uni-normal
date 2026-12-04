import { describe, expect, it } from 'vitest'
import { GAME_CONFIG } from '../src/config'
import { D } from '../src/utils/bigNumber'
import {
  DEFAULT_SAVE_KEY,
  SAVE_SCHEMA_VERSION,
  createMemoryStorage,
  deserializeSave,
  migrateSaveData,
  parseSaveJson,
  serializeGameState,
  serializeSaveJson,
  type SaveStorage,
} from '../src/game/save'
import { AUTO_SAVE_INTERVAL_MS, SETTINGS_KEY, SaveController } from '../src/game/saveController'
import { createTestEngine } from './fixtures'

const T0 = 1_700_000_000_000

function createHarness(options: {
  storage?: SaveStorage
  saveKey?: string
  settingsKey?: string
  autoSaveIntervalMs?: number
} = {}) {
  const storage = options.storage ?? createMemoryStorage()
  const engine = createTestEngine()
  let now = T0
  const controller = new SaveController({
    config: GAME_CONFIG,
    engine,
    storage,
    saveKey: options.saveKey,
    settingsKey: options.settingsKey,
    autoSaveIntervalMs: options.autoSaveIntervalMs,
    now: () => now,
  })
  return {
    storage,
    engine,
    controller,
    setNow: (value: number) => {
      now = value
    },
    advance: (ms: number) => {
      now += ms
    },
  }
}

describe('存档序列化与校验', () => {
  it('序列化后可以完整还原阶段、粒子、设置与统计', () => {
    const engine = createTestEngine()
    engine.setPhase('0D')
    engine.state.energy = D('12345678901234567890')
    engine.state.stringModes = 4
    engine.state.unlockedParticles.darkMatter = true
    engine.state.particles.darkMatter = D(1234)
    engine.state.settings.decimals = 4
    engine.state.settings.autoSave = false
    engine.state.stats.playTimeSeconds = 42
    engine.state.stats.firstCompletedGroup = 'G1'

    const saved = serializeGameState(engine.state, T0)
    expect(saved.version).toBe(SAVE_SCHEMA_VERSION)
    expect(saved.energy).toBe(D('12345678901234567890').toString())

    const result = deserializeSave(saved, GAME_CONFIG)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.savedAt).toBe(T0)
    expect(result.state.phase).toBe('0D')
    expect(result.state.energy.eq('12345678901234567890')).toBe(true)
    expect(result.state.stringModes).toBe(4)
    expect(result.state.unlockedParticles.darkMatter).toBe(true)
    expect(result.state.particles.darkMatter.eq(1234)).toBe(true)
    expect(result.state.settings).toEqual({ autoSave: false, decimals: 4 })
    expect(result.state.stats.playTimeSeconds).toBe(42)
    expect(result.state.stats.firstCompletedGroup).toBe('G1')
  })

  it('JSON 解析能区分空文本、损坏 JSON 与非法内容', () => {
    expect(parseSaveJson('', GAME_CONFIG).ok).toBe(false)
    const broken = parseSaveJson('{not json', GAME_CONFIG)
    expect(broken.ok).toBe(false)
    if (!broken.ok) expect(broken.code).toBe('malformed')

    const invalid = parseSaveJson(JSON.stringify({ version: 3, energy: '-1' }), GAME_CONFIG)
    expect(invalid.ok).toBe(false)
    if (!invalid.ok) expect(invalid.code).toBe('invalid')
  })

  it('拒绝高于当前版本的存档', () => {
    const result = migrateSaveData({ version: SAVE_SCHEMA_VERSION + 1 })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.code).toBe('version-incompatible')
  })

  it('v2 旧存档迁移为 0C 新结构', () => {
    const migrated = migrateSaveData({
      version: 2,
      savedAt: T0,
      stageId: 2,
      resources: { energy: '12345', stringModes: '4' },
      upgradeLevels: { gravity: 1, spacetimeCurvature: 10 },
      stats: { playTimeSeconds: 99, manualExcitations: 3 },
    })
    expect(migrated.ok).toBe(true)
    if (!migrated.ok) return
    expect(migrated.version).toBe(5)
    expect(migrated.data.phase).toBe('0C')
    expect(migrated.data.compressionLevel).toBe(8)
    expect(migrated.data.stringModes).toBe(4)
    expect(migrated.data.universeTime).toBe('1e-36')
    expect(migrated.data.settings).toEqual({ autoSave: true, decimals: 2 })

    const loaded = deserializeSave(migrated.data, GAME_CONFIG)
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    expect(loaded.state.phase).toBe('0C')
    expect(loaded.state.energy.eq(12345)).toBe(true)
    expect(loaded.state.gravityUnlocked).toBe(true)
  })

  it('v1 旧存档把 particles 资源迁移为弦模', () => {
    const migrated = migrateSaveData({
      version: 1,
      savedAt: T0,
      stageId: 1,
      resources: { energy: '10', particles: '7' },
    })
    expect(migrated.ok).toBe(true)
    if (!migrated.ok) return
    expect(migrated.version).toBe(5)
    const loaded = deserializeSave(migrated.data, GAME_CONFIG)
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    expect(loaded.state.stringModes).toBe(7)
  })

  it('载入修正：保留库存、截断等级、补结算完成', () => {
    const base = serializeGameState(createTestEngine().state, T0)
    const raw = {
      ...base,
      phase: '0D',
      energy: '0',
      compressionLevel: 2,
      reheatProgress: '0.4',
      stringModes: 18,
      particles: { darkMatter: '500' },
      unlockedParticles: { darkMatter: true },
      settings: { autoSave: true, decimals: 9 },
    }

    const loaded = deserializeSave(raw, GAME_CONFIG)
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    expect(loaded.state.compressionLevel).toBe(8)
    expect(loaded.state.reheatProgress.eq(1)).toBe(true)
    expect(loaded.state.particles.darkMatter.eq(500)).toBe(true)
    expect(loaded.state.settings.decimals).toBe(2)
    expect(loaded.state.stringModes).toBe(17)
  })

  it('载入时 0D 已满足全部条件则补结算并自动进入 1A', () => {
    const engine = createTestEngine()
    engine.setPhase('0D')
    for (const particle of GAME_CONFIG.particles) {
      engine.state.unlockedParticles[particle.id] = true
      engine.state.particles[particle.id] = D(GAME_CONFIG.phase0.particleCompletionBatch)
    }
    engine.state.energy = D('987654321')
    const raw = serializeGameState(engine.state, T0)
    const loaded = deserializeSave(raw, GAME_CONFIG)
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    expect(loaded.state.phase).toBe('1A')
    expect(loaded.state.phase1.entered).toBe(true)
    expect(loaded.state.energy.eq('987654321')).toBe(true)
  })
})

describe('存档协调器', () => {
  it('手动保存与恢复', () => {
    const harness = createHarness()
    harness.engine.injectResource('energy', 1234)
    const saved = harness.controller.saveNow()
    expect(saved.ok).toBe(true)

    const other = createTestEngine()
    const otherController = new SaveController({
      config: GAME_CONFIG,
      engine: other,
      storage: harness.storage,
      now: () => T0,
    })
    const restored = otherController.restore()
    expect(restored.status).toBe('restored')
    expect(other.state.energy.eq(1234)).toBe(true)
  })

  it('自动保存受开关与间隔控制', () => {
    const harness = createHarness({ autoSaveIntervalMs: AUTO_SAVE_INTERVAL_MS })
    expect(harness.controller.tickAutoSave()).toBe(false)

    harness.advance(AUTO_SAVE_INTERVAL_MS)
    expect(harness.controller.tickAutoSave()).toBe(true)
    expect(harness.storage.getItem(DEFAULT_SAVE_KEY)).not.toBeNull()

    harness.controller.setAutoSave(false)
    harness.advance(AUTO_SAVE_INTERVAL_MS * 2)
    expect(harness.controller.tickAutoSave()).toBe(false)
  })

  it('小数位数写入设置并随存档保存', () => {
    const harness = createHarness()
    harness.controller.setDecimals(4)
    expect(harness.engine.state.settings.decimals).toBe(4)
    const raw = harness.storage.getItem(SETTINGS_KEY)
    expect(raw).toContain('"decimals":4')

    harness.controller.saveNow()
    const loaded = deserializeSave(
      JSON.parse(harness.storage.getItem(DEFAULT_SAVE_KEY) ?? '{}'),
      GAME_CONFIG,
    )
    expect(loaded.ok).toBe(true)
    if (loaded.ok) expect(loaded.state.settings.decimals).toBe(4)
  })

  it('硬重置回到 0A 并恢复默认设置', () => {
    const harness = createHarness()
    harness.engine.setPhase('0D')
    harness.engine.state.energy = D('1e12')
    harness.engine.state.stringModes = 5
    harness.controller.setDecimals(4)
    harness.controller.setAutoSave(false)

    const outcome = harness.controller.hardReset()
    expect(outcome.ok).toBe(true)
    expect(harness.engine.state.phase).toBe('0A')
    expect(harness.engine.state.energy.eq(0)).toBe(true)
    expect(harness.engine.state.stringModes).toBe(0)
    expect(harness.engine.state.settings).toEqual({ autoSave: true, decimals: 2 })
    expect(harness.controller.autoSaveEnabled).toBe(true)
    expect(harness.controller.decimals).toBe(2)
  })

  it('导入先校验再替换，关闭自动保存时不写入', () => {
    const harness = createHarness()
    harness.controller.setAutoSave(false)
    harness.engine.injectResource('energy', 42)
    const json = harness.controller.exportJson()

    harness.engine.injectResource('energy', 999)
    const outcome = harness.controller.importFromText(json)
    expect(outcome.ok).toBe(true)
    expect(harness.engine.state.energy.eq(42)).toBe(true)
    if (outcome.ok) expect(outcome.persisted).toBe(false)
    expect(harness.controller.lastSavedAt).toBeNull()
  })

  it('恢复失败时暂停保存，确认覆盖后恢复', () => {
    const storage = createMemoryStorage({ [DEFAULT_SAVE_KEY]: '{broken' })
    const harness = createHarness({ storage })
    const restored = harness.controller.restore()
    expect(restored.status).toBe('failed')
    expect(harness.controller.saveBlocked).toBe(true)
    expect(harness.controller.saveNow().ok).toBe(false)

    const overwritten = harness.controller.confirmOverwriteSave()
    expect(overwritten.ok).toBe(true)
    expect(harness.controller.saveBlocked).toBe(false)
  })

  it('设置文件损坏时回落到默认设置', () => {
    const storage = createMemoryStorage({ [SETTINGS_KEY]: '{broken' })
    const harness = createHarness({ storage })
    expect(harness.controller.autoSaveEnabled).toBe(true)
    expect(harness.controller.decimals).toBe(2)
  })

  it('导出 JSON 包含当前版本与保存时间', () => {
    const harness = createHarness()
    const parsed = JSON.parse(serializeSaveJson(harness.engine.state, T0))
    expect(parsed.version).toBe(SAVE_SCHEMA_VERSION)
    expect(parsed.savedAt).toBe(T0)
  })
})
