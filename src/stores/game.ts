import { defineStore } from 'pinia'
import { AUTO_SAVE_INTERVAL_MS, SAVE_STORAGE_KEY } from '../config/game'
import {
  advanceStage0,
  energyPerSecond,
  finalizeStage0,
  purchaseCurvature,
  purchaseExpansion,
  purchaseGravity,
  purchaseInflation,
  purchaseStrongForce,
  condenseStringMode,
  settleOfflineStage0,
  unlockParticle,
  type OfflineSettlement,
  type PurchaseResult,
} from '../game/stage0'
import { createSaveFile, decodeSave, encodeSave } from '../game/save'
import { createInitialState } from '../game/types'
import type { Decimals, GameState, ParticleId } from '../game/types'
import { formatDecimal, formatDuration } from '../utils/bignum'

export interface OfflineSummary extends OfflineSettlement {
  message: string
}

let autoSaveTimer: ReturnType<typeof setInterval> | null = null

function offlineMessage(settlement: OfflineSettlement, decimals: Decimals): string {
  if (settlement.clockRollback) return '检测到系统时间回拨，已重置离线计时'
  const parts: string[] = [`离线 ${formatDuration(settlement.seconds)}`]
  if (settlement.energyGained.gt(0)) {
    parts.push(`获得 ${formatDecimal(settlement.energyGained, decimals)} Eₚ`)
  }
  if (settlement.particleGained.gt(0)) {
    parts.push(`每种已解锁粒子 +${formatDecimal(settlement.particleGained, decimals)}`)
  }
  if (settlement.completed) parts.push('再加热已完成')
  return parts.join('，')
}

export const useGameStore = defineStore('game', {
  state: () => ({
    game: createInitialState() as GameState,
    ready: false,
    lastSavedAt: null as number | null,
    offlineSummary: null as OfflineSummary | null,
    notice: '',
    loadError: '',
  }),
  getters: {
    energyText(state): string {
      return formatDecimal(state.game.energy, state.game.settings.decimals)
    },
    rateText(state): string {
      return `${formatDecimal(energyPerSecond(state.game), state.game.settings.decimals)} Eₚ/秒`
    },
    lastSavedText(state): string {
      return state.lastSavedAt === null
        ? '尚未保存'
        : new Date(state.lastSavedAt).toLocaleString('zh-CN')
    },
  },
  actions: {
    load() {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY)
      if (raw === null) {
        this.game = createInitialState()
        this.notice = '未找到存档，已开始新游戏'
      } else {
        const result = decodeSave(raw)
        if (result.ok) {
          this.game = result.state
          this.lastSavedAt = result.savedAt
          this.notice = result.repaired ? '存档已修正并载入' : '存档已载入'
        } else {
          this.backupCorrupt(raw)
          this.game = createInitialState()
          this.loadError = result.error
          this.notice = '存档损坏或版本不兼容，已保留错误文件并开始新游戏'
        }
      }
      this.applyOffline()
      this.ready = true
      this.restartAutoSave()
    },
    applyOffline() {
      const now = Date.now()
      const settlement = settleOfflineStage0(this.game, now)
      const completedOnLoad = finalizeStage0(this.game, now)
      this.game.lastSaveAt = now

      if (settlement.clockRollback) {
        this.offlineSummary = { ...settlement, message: offlineMessage(settlement, this.game.settings.decimals) }
      } else if (
        completedOnLoad ||
        (settlement.seconds >= 1 && (settlement.energyGained.gt(0) || settlement.particleGained.gt(0)))
      ) {
        const merged: OfflineSettlement = {
          ...settlement,
          completed: settlement.completed || completedOnLoad,
        }
        this.offlineSummary = {
          ...merged,
          message: offlineMessage(merged, this.game.settings.decimals),
        }
      }
    },
    tick(deltaMs: number) {
      if (!this.ready || !Number.isFinite(deltaMs) || deltaMs <= 0) return
      const events = advanceStage0(this.game, deltaMs / 1000, Date.now())
      if (events.length > 0) this.notice = events[events.length - 1]
    },
    applyPurchase(result: PurchaseResult): boolean {
      if (!result.ok) {
        this.notice = result.error
        return false
      }
      this.notice =
        this.game.phase === 'complete' ? '18 种基本粒子已产生，再加热完成' : result.message
      return true
    },
    buyGravity() {
      this.applyPurchase(purchaseGravity(this.game))
    },
    buyExpansion() {
      this.applyPurchase(purchaseExpansion(this.game))
    },
    buyCurvature() {
      this.applyPurchase(purchaseCurvature(this.game))
    },
    buyStrongForce() {
      this.applyPurchase(purchaseStrongForce(this.game))
    },
    buyInflation() {
      this.applyPurchase(purchaseInflation(this.game))
    },
    condenseStringMode() {
      this.applyPurchase(condenseStringMode(this.game))
    },
    unlockParticle(id: ParticleId) {
      this.applyPurchase(unlockParticle(this.game, id, Date.now()))
    },
    fastForward(seconds: number) {
      if (!this.ready || !Number.isFinite(seconds) || seconds <= 0) return
      const now = Date.now()
      let remaining = Math.min(seconds, 3600)
      let lastEvent = ''
      while (remaining > 0 && this.game.phase !== 'complete') {
        const dt = Math.min(0.2, remaining)
        const events = advanceStage0(this.game, dt, now)
        if (events.length > 0) lastEvent = events[events.length - 1]
        remaining -= dt
      }
      this.notice = lastEvent || `已快进 ${formatDuration(seconds)}`
    },
    save(options: { keepLastSaveAt?: boolean } = {}) {
      const now = Date.now()
      if (!options.keepLastSaveAt) this.game.lastSaveAt = now
      localStorage.setItem(SAVE_STORAGE_KEY, encodeSave(createSaveFile(this.game, now)))
      this.lastSavedAt = now
    },
    exportText(): string {
      return encodeSave(createSaveFile(this.game, Date.now()))
    },
    importText(text: string): boolean {
      const result = decodeSave(text)
      if (!result.ok) {
        this.loadError = result.error
        this.notice = `导入失败：${result.error}`
        return false
      }
      this.game = result.state
      this.lastSavedAt = result.savedAt
      this.loadError = ''
      this.applyOffline()
      this.save()
      this.notice = result.repaired ? '存档导入成功（已修正部分字段）' : '存档导入成功'
      this.restartAutoSave()
      return true
    },
    setAutoSave(enabled: boolean) {
      this.game.settings.autoSave = enabled
      this.restartAutoSave()
      this.save()
    },
    setDecimals(value: Decimals) {
      this.game.settings.decimals = value
      this.save()
    },
    hardReset() {
      this.game = createInitialState()
      this.offlineSummary = null
      this.loadError = ''
      this.notice = '已硬重置，进度回到 0A'
      this.save()
      this.restartAutoSave()
    },
    simulateOffline(seconds: number) {
      if (autoSaveTimer !== null) {
        clearInterval(autoSaveTimer)
        autoSaveTimer = null
      }
      this.game.lastSaveAt = Date.now() - seconds * 1000
      this.save({ keepLastSaveAt: true })
      window.location.reload()
    },
    dismissOffline() {
      this.offlineSummary = null
    },
    restartAutoSave() {
      if (autoSaveTimer !== null) {
        clearInterval(autoSaveTimer)
        autoSaveTimer = null
      }
      if (this.game.settings.autoSave) {
        autoSaveTimer = setInterval(() => this.save(), AUTO_SAVE_INTERVAL_MS)
      }
    },
    backupCorrupt(raw: string) {
      localStorage.setItem(`${SAVE_STORAGE_KEY}.corrupt.${Date.now()}`, raw)
    },
  },
})
