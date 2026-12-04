import { defineStore } from 'pinia'
import { computed, markRaw, ref, shallowRef } from 'vue'
import { GAME_CONFIG, type Decimals, type ExciterId, type ParticleId, type Phase, type ResonanceId, type TuningId } from '../config'
import { GameEngine, type Phase1SupportId } from '../game/engine'
import {
  settleOffline,
  shouldShowOfflineSummary,
  type OfflineSummary,
} from '../game/offline'
import { DEFAULT_SAVE_KEY, type DeserializeResult } from '../game/save'
import { SETTINGS_KEY, SaveController, type ImportOutcome } from '../game/saveController'
import { buildSnapshot, type GameSnapshot } from '../game/snapshot'
import type { Phase1AutomationId } from '../game/types'
import { createBrowserSaveStorage } from '../storage/browserStorage'
import { D } from '../utils/bigNumber'

/** 界面刷新频率：逻辑每帧推进，展示值 10Hz 刷新以降低渲染压力 */
const PUBLISH_INTERVAL_MS = 100

/** 开发者模式使用独立存档键与设置键，不影响正式模式 */
const DEV_SAVE_KEY = `${DEFAULT_SAVE_KEY}.dev`
const DEV_SETTINGS_KEY = `${SETTINGS_KEY}.dev`

function detectDevMode(): boolean {
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('dev') === '1'
}

export const useGameStore = defineStore('game', () => {
  const engine = markRaw(new GameEngine(GAME_CONFIG))
  const devMode = detectDevMode()

  const { storage, persistent } = createBrowserSaveStorage()
  const storagePersistent = ref(persistent)

  const saveController = new SaveController({
    config: GAME_CONFIG,
    engine,
    storage,
    saveKey: devMode ? DEV_SAVE_KEY : DEFAULT_SAVE_KEY,
    settingsKey: devMode ? DEV_SETTINGS_KEY : SETTINGS_KEY,
  })

  const restoreOutcome = saveController.restore()

  // 离线结算在恢复存档时立即执行；摘要用 shallowRef，避免 Vue 深度代理 Decimal
  const offlineSummary = shallowRef<OfflineSummary | null>(null)
  if (restoreOutcome.status === 'restored') {
    const summary = settleOffline(engine.state, GAME_CONFIG, restoreOutcome.savedAt)
    if (shouldShowOfflineSummary(summary)) offlineSummary.value = summary
  }

  const loadError = ref<string | null>(
    restoreOutcome.status === 'failed'
      ? `存档读取失败：${restoreOutcome.message}（原存档已保留，自动保存已暂停，请确认如何处理）`
      : null,
  )
  const autoSaveEnabled = ref(saveController.autoSaveEnabled)
  const decimals = ref<Decimals>(saveController.decimals)
  const lastSavedAt = ref<number | null>(saveController.lastSavedAt)
  const saveMessage = ref<string | null>(
    storagePersistent.value ? null : '当前浏览器禁止本地存储：进度无法持久化，关闭或刷新页面后会丢失。',
  )

  const revision = ref(0)

  let frameId: number | null = null
  let lastFrameAt = 0
  let lastPublishAt = 0
  let lastPhase: Phase = engine.state.phase

  const snapshot = computed<GameSnapshot>(() => {
    void revision.value
    return buildSnapshot(engine, { dev: devMode })
  })

  function publish(): void {
    revision.value += 1
  }

  function frame(now: number): void {
    const dt = (now - lastFrameAt) / 1000
    lastFrameAt = now
    engine.tick(dt)

    if (engine.state.phase !== lastPhase) {
      lastPhase = engine.state.phase
      lastPublishAt = now
      publish()
    } else if (now - lastPublishAt >= PUBLISH_INTERVAL_MS) {
      lastPublishAt = now
      publish()
    }

    if (saveController.tickAutoSave()) {
      lastSavedAt.value = saveController.lastSavedAt
      // 自动保存恢复成功时清除此前的失败提示，避免误导
      if (saveMessage.value?.startsWith('自动保存失败')) saveMessage.value = null
    }
    const autoSaveError = saveController.consumeAutoSaveError()
    if (autoSaveError) saveMessage.value = autoSaveError

    frameId = requestAnimationFrame(frame)
  }

  function start(): void {
    if (frameId !== null) return
    lastFrameAt = performance.now()
    lastPublishAt = lastFrameAt
    frameId = requestAnimationFrame(frame)
  }

  function stop(): void {
    if (frameId !== null) cancelAnimationFrame(frameId)
    frameId = null
  }

  function buyUpgrade(upgradeId: string): void {
    engine.buyUpgrade(upgradeId)
    publish()
  }

  function startExpansion(): void {
    engine.startExpansion()
    publish()
  }

  function condenseStringMode(): void {
    engine.condenseStringMode()
    publish()
  }

  function unlockParticle(particleId: ParticleId): void {
    engine.unlockParticle(particleId)
    publish()
  }

  function enterPhase1(): void {
    engine.enterPhase1()
    lastPhase = engine.state.phase
    publish()
  }

  function buyPhase1Exciter(id: ExciterId): void {
    engine.buyPhase1Exciter(id)
    publish()
  }

  function buyPhase1Support(id: Phase1SupportId): void {
    engine.buyPhase1Support(id)
    publish()
  }

  function activateResonance(id: ResonanceId): void {
    engine.activateResonance(id)
    publish()
  }

  function refineResonance(id: ResonanceId): void {
    engine.refineResonance(id)
    publish()
  }

  function pairProduce(multiplier: number): void {
    engine.pairProduce(multiplier)
    publish()
  }

  function vacuumCool(): void {
    engine.vacuumCool()
    publish()
  }

  function selectPreheatTarget(id: ResonanceId): void {
    engine.selectPreheatTarget(id)
    publish()
  }

  function injectPreheat(): void {
    engine.injectPreheat()
    publish()
  }

  function assembleNucleon(kind: 'proton' | 'neutron'): void {
    engine.assembleNucleon(kind)
    publish()
  }

  function convertNucleon(from: 'proton' | 'neutron'): void {
    engine.convertNucleon(from)
    publish()
  }

  function buyRatioController(): void {
    engine.buyRatioController()
    publish()
  }

  function setRatioController(enabled: boolean): void {
    engine.setRatioController(enabled)
    publish()
  }

  function allocateTuning(id: TuningId): void {
    engine.allocateTuning(id)
    publish()
  }

  function resetTuning(): void {
    engine.resetTuning()
    publish()
  }

  function setPhase1Automation(id: Phase1AutomationId, enabled: boolean): void {
    engine.setPhase1Automation(id, enabled)
    publish()
  }

  function setDecimals(value: Decimals): void {
    saveController.setDecimals(value)
    decimals.value = saveController.decimals
    publish()
  }

  function toggleAutoSave(enabled: boolean): void {
    saveController.setAutoSave(enabled)
    autoSaveEnabled.value = enabled
    saveMessage.value = enabled
      ? '已开启自动保存（每 10 秒）'
      : '已关闭自动保存：仅在手动保存时写入'
  }

  function saveNow(): void {
    const outcome = saveController.saveNow()
    if (outcome.ok) {
      lastSavedAt.value = outcome.savedAt
      saveMessage.value = devMode ? '已保存到开发者存档' : '已手动保存'
      return
    }
    saveMessage.value = `保存失败：${outcome.message}`
  }

  function exportSaveJson(): string {
    saveMessage.value = '已导出当前进度（不会覆盖本地存档）'
    return saveController.exportJson()
  }

  /** 导出恢复失败时未能读取的原始存档文本，便于玩家覆盖前备份 */
  function exportOriginalSaveText(): string | null {
    const text = saveController.readOriginalSaveText()
    saveMessage.value = text === null ? '未能读取原存档内容' : '已导出原存档内容'
    return text
  }

  /** 玩家确认以当前进度覆盖无法恢复的原存档 */
  function confirmOverwrite(): void {
    const outcome = saveController.confirmOverwriteSave()
    if (!outcome.ok) {
      saveMessage.value = `保存失败：${outcome.message}`
      return
    }
    loadError.value = null
    lastSavedAt.value = outcome.savedAt
    saveMessage.value = '已覆盖原存档并保存当前进度'
  }

  function checkImport(text: string): DeserializeResult {
    const result = saveController.validateImport(text)
    if (!result.ok) saveMessage.value = `导入失败：${result.message}`
    return result
  }

  function importSave(text: string): ImportOutcome {
    const outcome = saveController.importFromText(text)
    if (!outcome.ok) {
      saveMessage.value = `导入失败：${outcome.message}`
      return outcome
    }
    autoSaveEnabled.value = saveController.autoSaveEnabled
    decimals.value = saveController.decimals
    offlineSummary.value = null
    lastPhase = engine.state.phase
    publish()
    loadError.value = null
    lastSavedAt.value = saveController.lastSavedAt
    saveMessage.value = outcome.persisted
      ? '已导入并写入本地存档'
      : '已导入；自动保存已关闭，尚未写入本地存档'
    return outcome
  }

  function hardReset(): void {
    const outcome = saveController.hardReset()
    autoSaveEnabled.value = saveController.autoSaveEnabled
    decimals.value = saveController.decimals
    offlineSummary.value = null
    lastPhase = engine.state.phase
    lastSavedAt.value = saveController.lastSavedAt
    publish()
    saveMessage.value = outcome.ok
      ? '已重置全部进度并写入初始存档'
      : `重置后写入存档失败：${outcome.message}`
  }

  function dismissOfflineSummary(): void {
    offlineSummary.value = null
  }

  function devInject(resourceId: string, amount: string): void {
    if (!devMode) return
    engine.injectResource(resourceId, D(amount))
    publish()
  }

  function devSetPhase(phase: Phase): void {
    if (!devMode) return
    engine.setPhase(phase)
    lastPhase = engine.state.phase
    publish()
  }

  function devSetSpeed(multiplier: number): void {
    if (!devMode) return
    engine.setSpeedMultiplier(multiplier)
    publish()
  }

  function devFastForward(seconds: number): void {
    if (!devMode) return
    engine.simulate(seconds)
    lastPhase = engine.state.phase
    publish()
  }

  function devDumpState(): void {
    if (!devMode) return
    console.log('[dev] game state', {
      phase: engine.state.phase,
      energy: engine.state.energy.toString(),
      stringModes: engine.state.stringModes,
      gravityUnlocked: engine.state.gravityUnlocked,
      compressionLevel: engine.state.compressionLevel,
      inflationLevel: engine.state.inflationLevel,
      reheatProgress: engine.state.reheatProgress.toString(),
      particles: Object.fromEntries(
        Object.entries(engine.state.particles).map(([id, value]) => [id, value.toString()]),
      ),
      unlockedParticles: engine.state.unlockedParticles,
      phase1: {
        entered: engine.state.phase1.entered,
        logTime: engine.state.phase1.logTime.toString(),
        n: engine.state.phase1.n.toString(),
        exciters: engine.state.phase1.exciters,
        resonances: engine.state.phase1.resonances,
        protons: engine.state.phase1.protons.toString(),
        neutrons: engine.state.phase1.neutrons.toString(),
        tuning: engine.state.phase1.tuning,
      },
      stats: engine.state.stats,
      speed: engine.getSpeedMultiplier(),
    })
  }

  return {
    devMode,
    snapshot,
    storagePersistent,
    offlineSummary,
    loadError,
    autoSaveEnabled,
    decimals,
    lastSavedAt,
    saveMessage,
    start,
    stop,
    buyUpgrade,
    startExpansion,
    condenseStringMode,
    unlockParticle,
    enterPhase1,
    buyPhase1Exciter,
    buyPhase1Support,
    activateResonance,
    refineResonance,
    pairProduce,
    vacuumCool,
    selectPreheatTarget,
    injectPreheat,
    assembleNucleon,
    convertNucleon,
    buyRatioController,
    setRatioController,
    allocateTuning,
    resetTuning,
    setPhase1Automation,
    setDecimals,
    toggleAutoSave,
    saveNow,
    dismissOfflineSummary,
    exportSaveJson,
    exportOriginalSaveText,
    confirmOverwrite,
    checkImport,
    importSave,
    hardReset,
    devInject,
    devSetPhase,
    devSetSpeed,
    devFastForward,
    devDumpState,
  }
})
