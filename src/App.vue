<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import DevPanel from './components/DevPanel.vue'
import OfflineSummaryCard from './components/OfflineSummaryCard.vue'
import ParticlePanel from './components/ParticlePanel.vue'
import Phase1Panel from './components/Phase1Panel.vue'
import ResourcePanel from './components/ResourcePanel.vue'
import SettingsPanel from './components/SettingsPanel.vue'
import StageBanner from './components/StageBanner.vue'
import TheoryPanel from './components/TheoryPanel.vue'
import UpgradeShop from './components/UpgradeShop.vue'
import type { ExciterId, ParticleId, ResonanceId, TuningId } from './config'
import type { Phase1AutomationId } from './game/types'
import { useGameStore } from './stores/game'

type TabId = 'main' | 'particles' | 'theory'

const store = useGameStore()
const {
  snapshot,
  autoSaveEnabled,
  decimals,
  lastSavedAt,
  saveMessage,
  loadError,
  storagePersistent,
  offlineSummary,
} = storeToRefs(store)

const activeTab = ref<TabId>('main')
const settingsOpen = ref(false)

const unlockableCount = computed(() =>
  snapshot.value.particleGroups.reduce(
    (total, group) => total + group.particles.filter((particle) => particle.canUnlock).length,
    0,
  ),
)
const theoryAttention = computed(() =>
  snapshot.value.theory.some((force) => force.buy?.canBuy),
)
const reheatPercent = computed(
  () => `${(snapshot.value.universe.reheatProgress * 100).toFixed(decimals.value)}%`,
)
const upgradeSubtitle = computed(() => {
  const phase = snapshot.value.stage.phase
  if (phase === '0B') return '购买时空曲率'
  if (phase === '0C') return '时空曲率与空间暴胀'
  if (phase === '0D' || phase === 'complete') return '已购买升级'
  return '第0阶段升级'
})

onMounted(() => store.start())
onUnmounted(() => store.stop())

function downloadText(text: string, filename: string): void {
  const blob = new Blob([text], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function timestampSuffix(): string {
  return new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
}

function handleExport(): void {
  downloadText(store.exportSaveJson(), `physics-game-save-${timestampSuffix()}.json`)
}

function handleBackupOriginal(): void {
  const text = store.exportOriginalSaveText()
  if (text === null) return
  downloadText(text, `physics-game-original-save-${timestampSuffix()}.json`)
}

function handleConfirmOverwrite(): void {
  if (!window.confirm('将用当前进度覆盖无法恢复的原存档，确定继续吗？')) return
  store.confirmOverwrite()
}

function handleImport(text: string): void {
  const check = store.checkImport(text)
  if (!check.ok) return
  if (!window.confirm('导入存档会覆盖当前进度，确定继续吗？')) return
  store.importSave(text)
}

function handleBuyForce(action: 'gravity' | 'strongForce'): void {
  store.buyUpgrade(action)
}

function handleUnlockParticle(particleId: string): void {
  store.unlockParticle(particleId as ParticleId)
}

function handleBuyExciter(id: ExciterId): void {
  store.buyPhase1Exciter(id)
}

function handleBuyPhase1Support(id: string): void {
  store.buyPhase1Support(id as Parameters<typeof store.buyPhase1Support>[0])
}

function handleActivateResonance(id: ResonanceId): void {
  store.activateResonance(id)
}

function handleRefineResonance(id: ResonanceId): void {
  store.refineResonance(id)
}

function handleSelectPreheatTarget(id: ResonanceId): void {
  store.selectPreheatTarget(id)
}

function handleAssemble(kind: 'proton' | 'neutron'): void {
  store.assembleNucleon(kind)
}

function handleConvert(from: 'proton' | 'neutron'): void {
  store.convertNucleon(from)
}

function handleAllocateTuning(id: TuningId): void {
  store.allocateTuning(id)
}

function handleToggleAutomation(id: Phase1AutomationId, enabled: boolean): void {
  store.setPhase1Automation(id, enabled)
}

function handleHardReset(): void {
  store.hardReset()
  activeTab.value = 'main'
}
</script>

<template>
  <div class="app-shell">
    <header class="app-header">
      <div class="title-block">
        <h1>{{ snapshot.meta.title }}</h1>
        <p class="muted">{{ snapshot.meta.subtitle }}</p>
      </div>
      <div class="header-badges">
        <span class="tag">{{ snapshot.meta.version }}</span>
        <span v-if="snapshot.meta.temporaryBalance" class="tag tag-warn">占位数值</span>
        <span v-if="snapshot.dev" class="tag tag-dev">DEV</span>
        <button type="button" class="settings-button" @click="settingsOpen = true">设置</button>
      </div>
    </header>

    <ResourcePanel class="top-resources" :resources="snapshot.resources" />

    <nav class="tab-nav" aria-label="界面切换">
      <button
        type="button"
        class="tab-button"
        :class="{ active: activeTab === 'main' }"
        @click="activeTab = 'main'"
      >
        主界面
      </button>
      <button
        type="button"
        class="tab-button"
        :class="{ active: activeTab === 'particles' }"
        @click="activeTab = 'particles'"
      >
        基本粒子
        <span v-if="unlockableCount > 0" class="tab-badge">{{ unlockableCount }} 可解锁</span>
      </button>
      <button
        type="button"
        class="tab-button"
        :class="{ active: activeTab === 'theory' }"
        @click="activeTab = 'theory'"
      >
        理论
        <span v-if="theoryAttention" class="tab-badge">可购买</span>
      </button>
    </nav>

    <main class="tab-content">
      <OfflineSummaryCard
        v-if="offlineSummary"
        :summary="offlineSummary"
        :decimals="decimals"
        :goal-text="snapshot.stage.goalText"
        :phase1-active="snapshot.phase1.active"
        @dismiss="store.dismissOfflineSummary()"
      />

      <template v-if="activeTab === 'main'">
        <div class="main-stack">
          <StageBanner :stage="snapshot.stage" :decimals="decimals" />

          <div class="layout">
            <div class="column">
              <UpgradeShop
                v-if="!snapshot.phase1.active && snapshot.upgrades.length > 0"
                :upgrades="snapshot.upgrades"
                title="升级"
                :subtitle="upgradeSubtitle"
                @buy="store.buyUpgrade($event)"
              />

              <section v-if="!snapshot.phase1.active" class="card action-card">
                <header class="card-head">
                  <h3>当前操作</h3>
                  <span class="tag">{{ snapshot.stage.label }}</span>
                </header>

                <template v-if="snapshot.stage.phase === '0A'">
                  <div v-if="!snapshot.universe.gravityUnlocked" class="action-block">
                    <p class="action-text">先在「理论」页购买引力（5 Eₚ），再触发宇宙膨胀。</p>
                    <button type="button" class="action-button" @click="activeTab = 'theory'">
                      <span class="action-main">前往理论页</span>
                      <span class="action-hint">购买引力</span>
                    </button>
                  </div>
                  <div v-else class="action-block">
                    <p class="action-text">
                      能量达到 {{ snapshot.universe.expansionCost }} Eₚ 后，手动触发宇宙膨胀。
                    </p>
                    <button
                      type="button"
                      class="action-button action-expand"
                      :disabled="!snapshot.universe.canStartExpansion"
                      @click="store.startExpansion()"
                    >
                      <span class="action-main">触发宇宙膨胀</span>
                      <span class="action-hint">消耗 {{ snapshot.universe.expansionCost }} Eₚ</span>
                    </button>
                  </div>
                </template>

                <template v-else-if="snapshot.stage.phase === '0B'">
                  <div class="action-block">
                    <p class="action-text">
                      时空曲率 {{ snapshot.stage.currentAmount }} / {{ snapshot.stage.goalAmount }}。
                      每级使时间流速 ×10。
                    </p>
                    <p v-if="!snapshot.stage.reached" class="action-text muted">
                      在「升级」区购买时空曲率。
                    </p>
                    <template v-else>
                      <p class="action-text ok-text">
                        时空曲率已满级，前往「理论」页购买强核力，进入空间暴胀。
                      </p>
                      <button
                        type="button"
                        class="action-button"
                        @click="activeTab = 'theory'"
                      >
                        <span class="action-main">前往理论页</span>
                        <span class="action-hint">购买强核力</span>
                      </button>
                    </template>
                  </div>
                </template>

                <template v-else-if="snapshot.stage.phase === '0C'">
                  <div class="action-block">
                    <p class="action-text">
                      再加热进度 {{ reheatPercent }}。在「升级」区购买空间暴胀可加快进度。
                    </p>
                    <div class="progress-track">
                      <div class="progress-fill" :style="{ width: reheatPercent }"></div>
                    </div>
                  </div>
                </template>

                <template v-else-if="snapshot.stage.phase === '0D'">
                  <div class="action-block">
                    <p class="action-text">
                      已解锁 {{ snapshot.universe.unlockedCount }} / 18 种基本粒子。
                      按 G1 → G5 顺序逐个解锁，每种消耗 1 个弦模。
                    </p>
                    <div class="progress-track">
                      <div
                        class="progress-fill"
                        :style="{
                          width: `${((snapshot.universe.unlockedCount / 18) * 100).toFixed(decimals)}%`,
                        }"
                      ></div>
                    </div>
                    <button
                      type="button"
                      class="action-button"
                      @click="activeTab = 'particles'"
                    >
                      <span class="action-main">前往基本粒子界面</span>
                      <span class="action-hint">
                        当前组：{{ snapshot.universe.currentGroupName ?? '—' }}
                      </span>
                    </button>
                  </div>
                </template>

                <template v-else>
                  <div class="action-block">
                    <p class="action-text ok-text">18 种基本粒子已产生，再加热自动完成。</p>
                    <p class="action-text muted">
                      用时 {{ snapshot.completion.elapsed }} · 粒子总数
                      {{ snapshot.completion.totalParticles }} · 首个完成组
                      {{ snapshot.completion.firstGroupName ?? '—' }}。
                    </p>
                    <p class="action-text">基本粒子库存已保存，正在自动进入第1阶段。</p>
                    <p class="action-text muted">
                      第0阶段完成后无需手动确认，粒子库存、强核力与理论被动将直接带入 1A。
                    </p>
                  </div>
                </template>

                <div
                  v-if="
                    snapshot.universe.strongForceUnlocked &&
                    snapshot.stage.phase !== 'complete'
                  "
                  class="action-block condense-block"
                >
                  <p class="action-text">
                    弦模
                    {{
                      snapshot.resources.find((resource) => resource.id === 'stringModes')
                        ?.amount ?? '0'
                    }}
                    个 · 剩余可凝聚 {{ snapshot.universe.stringModesRemaining }} / 18。
                  </p>
                  <button
                    type="button"
                    class="action-button action-condense"
                    :disabled="!snapshot.universe.canCondenseStringMode"
                    @click="store.condenseStringMode()"
                  >
                    <span class="action-main">凝聚弦模 +1</span>
                    <span class="action-hint">消耗 {{ snapshot.universe.stringModeCost }} Eₚ</span>
                  </button>
                </div>
              </section>

              <Phase1Panel
                v-else
                :phase1="snapshot.phase1"
                :phase="snapshot.stage.phase"
                :decimals="decimals"
                @buy-exciter="handleBuyExciter"
                @buy-support="handleBuyPhase1Support"
                @activate-resonance="handleActivateResonance"
                @refine-resonance="handleRefineResonance"
                @pair="store.pairProduce($event)"
                @vacuum-cool="store.vacuumCool()"
                @select-preheat="handleSelectPreheatTarget"
                @inject-preheat="store.injectPreheat()"
                @assemble="handleAssemble"
                @convert="handleConvert"
                @buy-ratio-controller="store.buyRatioController()"
                @toggle-ratio="store.setRatioController($event)"
                @allocate-tuning="handleAllocateTuning"
                @reset-tuning="store.resetTuning()"
                @toggle-automation="handleToggleAutomation"
              />

              <DevPanel v-if="snapshot.dev" />
            </div>

            <aside class="column">
              <section class="card status-card">
                <header class="card-head">
                  <h3>宇宙状态</h3>
                  <span class="tag">{{ snapshot.stage.label }}</span>
                </header>
                <dl class="info-list">
                  <div>
                    <dt>宇宙时间</dt>
                    <dd>
                      {{
                        snapshot.phase1.active
                          ? snapshot.phase1.timeDisplay
                          : snapshot.universe.timeDisplay
                      }}
                    </dd>
                  </div>
                  <div>
                    <dt>时间流速</dt>
                    <dd>
                      {{
                        snapshot.phase1.active
                          ? snapshot.phase1.timeFlowDisplay
                          : snapshot.universe.timeFlowDisplay
                      }}
                    </dd>
                  </div>
                  <template v-if="snapshot.phase1.active">
                    <div>
                      <dt>物质粒子 N</dt>
                      <dd>{{ snapshot.phase1.n }}</dd>
                    </div>
                    <div>
                      <dt>共振 / 精炼</dt>
                      <dd>
                        {{ snapshot.phase1.activatedResonances }} / 11 ·
                        {{ snapshot.phase1.refinements }} 次
                      </dd>
                    </div>
                    <div>
                      <dt>总核子</dt>
                      <dd>{{ snapshot.phase1.assembly.totalNucleons }}</dd>
                    </div>
                    <div>
                      <dt>禁闭度</dt>
                      <dd>{{ snapshot.phase1.assembly.confinement }}</dd>
                    </div>
                    <div>
                      <dt>有效稳定度</dt>
                      <dd>{{ snapshot.phase1.assembly.effectiveStability }}</dd>
                    </div>
                  </template>
                  <div v-else>
                    <dt>宇宙尺度</dt>
                    <dd>{{ snapshot.universe.scaleDisplay }}</dd>
                  </div>
                  <div>
                    <dt>游玩时间</dt>
                    <dd>{{ snapshot.meta.playTime }}</dd>
                  </div>
                  <div>
                    <dt>游戏速度</dt>
                    <dd>{{ snapshot.meta.speed }}</dd>
                  </div>
                </dl>
              </section>
            </aside>
          </div>
        </div>
      </template>

      <ParticlePanel
        v-else-if="activeTab === 'particles'"
        :groups="snapshot.particleGroups"
        :unlocked-count="snapshot.universe.unlockedCount"
        :total-groups="snapshot.universe.totalGroups"
        :particles-open="snapshot.universe.particlesOpen"
        :phase="snapshot.stage.phase"
        :decimals="decimals"
        @unlock="handleUnlockParticle"
      />

      <TheoryPanel
        v-else
        :theory="snapshot.theory"
        @buy-force="handleBuyForce"
      />
    </main>

    <footer class="app-footer">
      <p v-if="snapshot.meta.temporaryBalance" class="muted">
        当前数值为第1阶段占位数据（设计文档§六），不代表最终平衡。
      </p>
      <p class="muted">
        第0阶段覆盖奇点至再加热；第1阶段覆盖粒子汤 → 共振激活 → 强子化 → 核子稳定。
      </p>
    </footer>

    <SettingsPanel
      v-if="settingsOpen"
      :auto-save-enabled="autoSaveEnabled"
      :decimals="decimals"
      :last-saved-at="lastSavedAt"
      :message="saveMessage"
      :load-error="loadError"
      :persistent-storage="storagePersistent"
      @close="settingsOpen = false"
      @toggle-auto-save="store.toggleAutoSave($event)"
      @set-decimals="store.setDecimals($event)"
      @save="store.saveNow()"
      @export="handleExport"
      @import="handleImport"
      @backup-original="handleBackupOriginal"
      @confirm-overwrite="handleConfirmOverwrite"
      @hard-reset="handleHardReset"
    />
  </div>
</template>

<style scoped>
.settings-button {
  padding: 0.32rem 0.8rem;
  border-radius: 999px;
  border: 1px solid rgba(110, 168, 255, 0.4);
  background: rgba(110, 168, 255, 0.12);
  color: var(--text);
  font-size: 0.78rem;
  cursor: pointer;
}

.settings-button:hover {
  background: rgba(110, 168, 255, 0.24);
}

.tab-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  padding: 0.3rem;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: rgba(10, 16, 30, 0.7);
  backdrop-filter: blur(12px);
  align-self: flex-start;
  box-shadow: 0 12px 30px rgba(2, 6, 18, 0.35);
}

.tab-button {
  position: relative;
  padding: 0.45rem 1.05rem;
  border-radius: 999px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--muted);
  font-size: 0.85rem;
  cursor: pointer;
  transition:
    background 150ms ease,
    color 150ms ease,
    border-color 150ms ease;
}

.tab-button:hover {
  color: var(--text);
}

.tab-button.active {
  color: var(--text);
  background: linear-gradient(135deg, rgba(125, 180, 255, 0.24), rgba(177, 140, 255, 0.16));
  border-color: rgba(126, 168, 255, 0.38);
  box-shadow: 0 0 18px rgba(125, 180, 255, 0.18);
}

.tab-badge {
  display: inline-flex;
  align-items: center;
  margin-left: 0.45rem;
  padding: 0.05rem 0.4rem;
  border-radius: 999px;
  background: rgba(255, 207, 107, 0.16);
  color: var(--warn);
  font-size: 0.66rem;
}

.tab-content,
.main-stack {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
}

.action-card {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.action-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.55rem;
  text-align: center;
}

.action-text {
  margin: 0;
  font-size: 0.88rem;
  line-height: 1.6;
}

.action-text.ok-text,
.ok-text {
  color: var(--ok);
}

.action-button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  width: min(100%, 360px);
  padding: 0.9rem 1.4rem;
  border: none;
  border-radius: 999px;
  cursor: pointer;
  color: #06101f;
  background: linear-gradient(130deg, #7db4ff, #b28dff 55%, #7db4ff);
  background-size: 200% 200%;
  box-shadow: 0 12px 30px rgba(110, 168, 255, 0.35);
  transition:
    transform 120ms ease,
    box-shadow 160ms ease,
    background-position 400ms ease;
}

.action-button:hover:not(:disabled) {
  background-position: 100% 50%;
  box-shadow: 0 16px 36px rgba(140, 160, 255, 0.45);
}

.action-button:active:not(:disabled) {
  transform: scale(0.97);
}

.action-button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  transform: none;
}

.action-expand {
  background: linear-gradient(130deg, #ffcf6b, #ff9d6b 55%, #ffcf6b);
  background-size: 200% 200%;
  box-shadow: 0 12px 30px rgba(255, 180, 100, 0.3);
}

.action-condense {
  background: linear-gradient(130deg, #7dffd0, #6ea8ff 55%, #a97bff);
  background-size: 200% 200%;
  box-shadow: 0 12px 30px rgba(110, 220, 200, 0.28);
}

.action-main {
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.action-hint {
  font-size: 0.82rem;
  opacity: 0.8;
  font-variant-numeric: tabular-nums;
}

.condense-block {
  padding-top: 0.8rem;
  border-top: 1px dashed rgba(120, 160, 255, 0.16);
}

.progress-track {
  width: 100%;
  height: 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--accent), var(--accent-2));
  box-shadow: 0 0 14px rgba(110, 168, 255, 0.55);
  transition: width 160ms linear;
}

.status-card {
  position: sticky;
  top: 1.25rem;
}

@media (max-width: 900px) {
  .status-card {
    position: static;
  }
}
</style>
