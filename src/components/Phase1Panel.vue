<script setup lang="ts">
import { computed } from 'vue'
import type { Decimals, ExciterId, Phase, ResonanceId, TuningId } from '../config'
import type { Phase1AutomationId } from '../game/types'
import type { Phase1Snapshot } from '../game/snapshot'

const props = defineProps<{
  phase1: Phase1Snapshot
  phase: Phase
  decimals: Decimals
}>()

const emit = defineEmits<{
  (event: 'buy-exciter', id: ExciterId): void
  (event: 'buy-support', id: string): void
  (event: 'activate-resonance', id: ResonanceId): void
  (event: 'refine-resonance', id: ResonanceId): void
  (event: 'pair', multiplier: number): void
  (event: 'vacuum-cool'): void
  (event: 'select-preheat', id: ResonanceId): void
  (event: 'inject-preheat'): void
  (event: 'assemble', kind: 'proton' | 'neutron'): void
  (event: 'convert', from: 'proton' | 'neutron'): void
  (event: 'buy-ratio-controller'): void
  (event: 'toggle-ratio', enabled: boolean): void
  (event: 'allocate-tuning', id: TuningId): void
  (event: 'reset-tuning'): void
  (event: 'toggle-automation', id: Phase1AutomationId, enabled: boolean): void
}>()

const is1A = computed(() => props.phase === '1A')
const is1C = computed(() => props.phase === '1C')
const is1D = computed(() => props.phase === '1D' || props.phase === 'complete1')
const canShowResonance = computed(() => !is1A.value)
const canShowAssembly = computed(() => is1C.value || is1D.value)
const pairMultipliers = [1, 10, 100]
const upgradeAutomation = computed(() =>
  props.phase1.automation.filter(
    (item) =>
      item.unlocked &&
      item.id !== 'assembleProton' &&
      item.id !== 'assembleNeutron',
  ),
)

function onAutomationToggle(id: Phase1AutomationId, event: Event): void {
  const target = event.target as HTMLInputElement
  emit('toggle-automation', id, target.checked)
}

function onRatioToggle(event: Event): void {
  const target = event.target as HTMLInputElement
  emit('toggle-ratio', target.checked)
}

function pairCan(multiplier: number): boolean {
  if (multiplier === 10) return props.phase1.pair.canPair10
  if (multiplier === 100) return props.phase1.pair.canPair100
  return props.phase1.pair.canPair
}

function formatHeatRatio(value: number): string {
  return Number.isFinite(value) ? `${value.toFixed(2)}×` : '∞'
}
</script>

<template>
  <section class="card phase1-card">
    <header class="card-head">
      <h3>第1阶段 · {{ phase1.completed ? '已完成' : phase }}</h3>
      <span class="tag">{{ phase1.completed ? '完成' : '运行中' }}</span>
    </header>

    <div v-if="phase1.active" class="phase1-summary">
      <div class="summary-item">
        <span class="summary-label">物质粒子 N</span>
        <strong class="summary-value">{{ phase1.n }}</strong>
      </div>
      <div class="summary-item">
        <span class="summary-label">宇宙时间</span>
        <strong class="summary-value">{{ phase1.timeDisplay }}</strong>
        <span class="summary-sub">{{ phase1.timeFlowDisplay }}</span>
      </div>
      <div class="summary-item">
        <span class="summary-label">热平衡</span>
        <strong class="summary-value">+{{ phase1.heatBalanceMultiplier }}</strong>
        <span class="summary-sub">库存比 {{ formatHeatRatio(phase1.heatBalanceRatio) }}</span>
      </div>
      <div class="summary-item">
        <span class="summary-label">重粒子加成</span>
        <strong class="summary-value">+{{ phase1.heavyBonus }}</strong>
        <span class="summary-sub">暗物质 {{ phase1.darkMatterBonus }}</span>
      </div>
      <div class="summary-item">
        <span class="summary-label">辐射压</span>
        <strong class="summary-value">+{{ phase1.radiationPressure }}</strong>
        <span class="summary-sub">电磁耦合提供</span>
      </div>
    </div>

    <div v-if="phase1.completed" class="completion-block">
      <p class="action-text ok-text">第1阶段完成：强子化结束，核子群体进入稳定态。</p>
      <p class="action-text muted">
        质子、中子、电子与光子库存保留；上/下夸克与胶子在进入第2阶段时清零。
        振动调律、理论被动、重粒子与暗物质加成交接至第2阶段。
      </p>
      <div class="completion-grid">
        <div class="summary-item">
          <span class="summary-label">总核子</span>
          <strong class="summary-value">{{ phase1.assembly.totalNucleons }}</strong>
        </div>
        <div class="summary-item">
          <span class="summary-label">质子 / 中子</span>
          <strong class="summary-value">
            {{ phase1.assembly.protons }} / {{ phase1.assembly.neutrons }}
          </strong>
        </div>
        <div class="summary-item">
          <span class="summary-label">有效稳定度</span>
          <strong class="summary-value">{{ phase1.assembly.effectiveStability }}</strong>
        </div>
        <div class="summary-item">
          <span class="summary-label">已分配调律</span>
          <strong class="summary-value">
            {{ phase1.tuning.allocated }} / {{ phase1.tuning.totalPoints }}
          </strong>
        </div>
      </div>
    </div>

    <div v-if="!phase1.active" class="action-block">
      <p class="action-text ok-text">第0阶段完成后会自动进入第1阶段。</p>
      <p class="action-text muted">
        u/d/e/γ 将成为四条激发线，其余粒子继续自动产生并提供被动加成。
      </p>
    </div>

    <template v-if="phase1.active">
      <p class="phase1-time-note">
        <span :class="{ ok: phase1.timeConditionReached }">
          时间条件 {{ phase1.timeConditionReached ? '已满足' : '未满足' }}
        </span>
        <span v-if="phase1.timeThresholdDisplay" class="muted">
          （下一阈值 {{ phase1.timeThresholdDisplay }}）
        </span>
      </p>

      <div class="section-title">
        <h4>四条激发线</h4>
        <span class="muted">
          每条线独立购买，u/d/e/γ 库存比 ≤{{ phase1.heatBalanceRatioTarget }} 时热平衡 +25%
        </span>
      </div>
      <div class="exciter-grid">
        <article v-for="exciter in phase1.exciters" :key="exciter.id" class="mini-card">
          <div class="mini-head">
            <span class="mini-symbol">{{ exciter.symbol }}</span>
            <strong>{{ exciter.name }}</strong>
            <span class="tag">Lv.{{ exciter.level }}</span>
          </div>
          <p class="mini-line">产量 +{{ exciter.rate }} / 秒</p>
          <button
            type="button"
            class="mini-button"
            :disabled="!exciter.canBuy"
            @click="emit('buy-exciter', exciter.id)"
          >
            升级 · {{ exciter.cost }} Eₚ
          </button>
        </article>
      </div>

      <div v-if="is1A" class="section-title">
        <h4>光子对产生</h4>
        <span class="muted">1,000 光子 → 500u + 500d，计入 N</span>
      </div>
      <div v-if="is1A" class="pair-row">
        <span class="muted">
          {{ phase1.pair.unlocked ? '已开放' : `N ≥ 50,000 后开放` }}
        </span>
        <button
          v-for="multiplier in pairMultipliers"
          :key="multiplier"
          type="button"
          class="mini-button"
          :disabled="!pairCan(multiplier)"
          @click="emit('pair', multiplier)"
        >
          ×{{ multiplier }}
        </button>
      </div>

      <template v-if="is1A">
        <div class="section-title">
          <h4>真空冷却</h4>
          <span class="muted">
            主动推进宇宙时间 · 1A 内最多 {{ phase1.cooling.max }} 个数量级
          </span>
        </div>
        <div class="cooling-card">
          <div class="cooling-info">
            <span class="muted">
              已推进 {{ phase1.cooling.used.toFixed(2) }} / {{ phase1.cooling.max }} 个数量级 ·
              每次 +{{ phase1.cooling.perClick }}
            </span>
            <span class="muted">单次消耗 {{ phase1.cooling.cost }} Eₚ（10 秒当前产量）</span>
          </div>
          <button
            type="button"
            class="mini-button"
            :disabled="!phase1.cooling.canUse"
            @click="emit('vacuum-cool')"
          >
            {{
              phase1.cooling.cooldown > 0
                ? `冷却 ${phase1.cooling.cooldown.toFixed(1)}s`
                : phase1.cooling.remaining <= 0
                  ? '已拉满'
                  : '真空冷却'
            }}
          </button>
        </div>
      </template>

      <template v-if="is1A">
        <div class="section-title">
          <h4>弱电预热</h4>
          <span class="muted">
            满 100% 后进入 1B 免费激活所选共振 · 不发放爆发
          </span>
        </div>
        <div class="preheat-card">
          <p v-if="!phase1.preheat.unlocked" class="mini-line">
            N ≥ 100,000 后开放。预热不发放爆发奖励；未满 100% 进入 1B 时全额返还已投入能量。
          </p>
          <template v-else>
            <div class="preheat-head">
              <span class="muted">
                目标：{{ phase1.preheat.targetName ?? '未选择' }}
                <template v-if="phase1.preheat.target">（{{ phase1.preheat.targetSymbol }}）</template>
              </span>
              <span class="muted">
                {{ phase1.preheat.progressPercent }} · 单次 {{ phase1.preheat.stepCost }} Eₚ
              </span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" :style="{ width: phase1.preheat.progressPercent }"></div>
            </div>
            <div v-if="!phase1.preheat.target || phase1.preheat.progress <= 0" class="preheat-options">
              <button
                v-for="option in phase1.preheat.options"
                :key="option.id"
                type="button"
                class="tuning-chip"
                :class="{ selected: option.id === phase1.preheat.target }"
                :disabled="!phase1.preheat.canSelect"
                @click="emit('select-preheat', option.id)"
              >
                <span class="mini-symbol">{{ option.symbol }}</span>
                <span class="tuning-name">{{ option.name }}</span>
                <span class="muted">{{ option.totalCost }} Eₚ</span>
              </button>
            </div>
            <div class="preheat-actions">
              <button
                type="button"
                class="mini-button"
                :disabled="!phase1.preheat.canInject"
                @click="emit('inject-preheat')"
              >
                {{
                  phase1.preheat.completed
                    ? '预热完成'
                    : phase1.preheat.cooldown > 0
                      ? `注入冷却 ${phase1.preheat.cooldown.toFixed(1)}s`
                      : `注入 ${(100 / phase1.preheat.steps).toFixed(0)}%`
                }}
              </button>
              <span v-if="phase1.preheat.completed" class="mini-line ok-text">
                满 100%：进入 1B 时免费激活，不发放爆发。
              </span>
              <span v-else-if="phase1.preheat.progress > 0" class="mini-line">
                已注入后目标锁定；未满 100% 进入 1B 将全额返还。
              </span>
            </div>
          </template>
        </div>
      </template>

      <div class="section-title">
        <h4>升级线</h4>
        <span class="muted">时间扭敧在当前子阶段有购买上限</span>
      </div>
      <div class="support-grid">
        <article
          v-for="item in phase1.support.filter((support) => support.unlocked || support.level > 0)"
          :key="item.id"
          class="mini-card"
        >
          <div class="mini-head">
            <strong>{{ item.name }}</strong>
            <span class="tag">Lv.{{ item.level }} / {{ item.maxLevel }}</span>
          </div>
          <p class="mini-line">{{ item.description }}</p>
          <button
            type="button"
            class="mini-button"
            :disabled="!item.canBuy"
            @click="emit('buy-support', item.id)"
          >
            {{ item.maxed ? '已满级' : `升级 · ${item.cost} Eₚ` }}
          </button>
          <span v-if="item.reason && !item.canBuy" class="mini-reason">{{ item.reason }}</span>
        </article>
      </div>

      <template v-if="canShowResonance">
        <div class="section-title">
          <h4>共振与精炼</h4>
          <span class="muted">
            {{ phase1.activatedResonances }} / 11 激活 · {{ phase1.refinements }} 次精炼
          </span>
        </div>
        <div class="resonance-grid">
          <article
            v-for="resonance in phase1.resonances"
            :key="resonance.id"
            class="mini-card"
            :class="{ activated: resonance.activated }"
          >
            <div class="mini-head">
              <span class="mini-symbol">{{ resonance.symbol }}</span>
              <strong>{{ resonance.name }}</strong>
              <span class="tag">
                {{ resonance.activated ? `★ ${resonance.refinements}` : '未激活' }}
              </span>
            </div>
            <p v-if="!resonance.activated" class="mini-line">激活：{{ resonance.activationCost }} Eₚ</p>
            <p v-else class="mini-line">
              精炼 {{ resonance.refinements }} / {{ resonance.maxRefinements }} ·
              {{ resonance.refineCost }} Eₚ
            </p>
            <button
              v-if="!resonance.activated"
              type="button"
              class="mini-button"
              :disabled="!resonance.canActivate"
              @click="emit('activate-resonance', resonance.id)"
            >
              激活
            </button>
            <button
              v-else
              type="button"
              class="mini-button"
              :disabled="!resonance.canRefine"
              @click="emit('refine-resonance', resonance.id)"
            >
              {{ resonance.refinements >= resonance.maxRefinements ? '精炼已满' : '精炼' }}
            </button>
          </article>
        </div>
      </template>

      <template v-if="canShowAssembly">
        <div class="section-title">
          <h4>强子化与核子装配</h4>
          <span class="muted">禁闭度由胶子场提供</span>
        </div>
        <div class="assembly-grid">
          <div class="stat-box">
            <span>总核子</span>
            <strong>{{ phase1.assembly.totalNucleons }}</strong>
          </div>
          <div class="stat-box">
            <span>质子</span>
            <strong>{{ phase1.assembly.protons }}</strong>
          </div>
          <div class="stat-box">
            <span>中子</span>
            <strong>{{ phase1.assembly.neutrons }}</strong>
          </div>
          <div class="stat-box">
            <span>禁闭度</span>
            <strong>{{ phase1.assembly.confinement }}</strong>
          </div>
          <div class="stat-box">
            <span>原始稳定度</span>
            <strong>{{ phase1.assembly.rawStability }}</strong>
          </div>
          <div class="stat-box">
            <span>有效稳定度</span>
            <strong>{{ phase1.assembly.effectiveStability }}</strong>
          </div>
          <div class="stat-box">
            <span>装配速度</span>
            <strong>{{ phase1.assembly.speed }}</strong>
          </div>
          <div class="stat-box">
            <span>返还比例</span>
            <strong>{{ phase1.assembly.bindingRefund }}</strong>
          </div>
        </div>
        <div class="assembly-actions">
          <button
            type="button"
            class="action-button"
            :disabled="!phase1.assembly.canAssembleProton"
            @click="emit('assemble', 'proton')"
          >
            <span class="action-main">装配质子</span>
            <span class="action-hint">2u + 1d + 1g · {{ phase1.assembly.netEnergyCost }} Eₚ</span>
          </button>
          <button
            type="button"
            class="action-button"
            :disabled="!phase1.assembly.canAssembleNeutron"
            @click="emit('assemble', 'neutron')"
          >
            <span class="action-main">装配中子</span>
            <span class="action-hint">1u + 2d + 1g · {{ phase1.assembly.netEnergyCost }} Eₚ</span>
          </button>
        </div>

        <div v-if="phase1.assembly.weakUnlocked" class="weak-row">
          <span class="muted">弱核力转换 · {{ phase1.assembly.weakConversionCost }} Eₚ</span>
          <button type="button" class="mini-button" @click="emit('convert', 'proton')">
            质子 → 中子
          </button>
          <button type="button" class="mini-button" @click="emit('convert', 'neutron')">
            中子 → 质子
          </button>
        </div>
      </template>

      <template v-if="is1D">
        <div class="section-title">
          <h4>比例控制器</h4>
          <span class="muted">每 2 秒自动转换，直到偏差 ≤5% 或能量不足</span>
        </div>
        <div class="ratio-row">
          <button
            v-if="!phase1.assembly.ratioControllerUnlocked"
            type="button"
            class="mini-button"
            :disabled="!phase1.assembly.canBuyRatioController"
            @click="emit('buy-ratio-controller')"
          >
            购买比例控制器 · {{ phase1.assembly.ratioControllerCost }} Eₚ
          </button>
          <label v-else class="toggle-label">
            <input
              type="checkbox"
              :checked="phase1.assembly.ratioControllerEnabled"
              @change="onRatioToggle"
            />
            启用比例控制器
          </label>
        </div>
      </template>

      <template v-if="phase1.tuning.unlocked">
        <div class="section-title">
          <h4>振动调律</h4>
          <span class="muted">
            可用 {{ phase1.tuning.available }} · 已分配 {{ phase1.tuning.allocated }} /
            {{ phase1.tuning.totalPoints }}（上限 54）
          </span>
        </div>
        <div class="tuning-grid">
          <button
            v-for="mode in phase1.tuning.modes"
            :key="mode.id"
            type="button"
            class="tuning-chip"
            :disabled="!mode.canAllocate"
            :title="mode.effect"
            @click="emit('allocate-tuning', mode.id)"
          >
            <span class="mini-symbol">{{ mode.symbol }}</span>
            <span class="tuning-name">{{ mode.name }}</span>
            <span class="tag">{{ mode.level }} / {{ mode.maxLevel }}</span>
          </button>
        </div>
        <button
          type="button"
          class="mini-button reset-button"
          :disabled="!phase1.tuning.canReset"
          @click="emit('reset-tuning')"
        >
          重置全部调律 · {{ phase1.tuning.resetCost }} Eₚ
        </button>
      </template>

      <div
        v-if="phase1.automationEnabled && upgradeAutomation.length > 0"
        class="section-title"
      >
        <h4>自动化</h4>
        <span class="muted">离线期间不自动购买升级</span>
      </div>
      <div
        v-if="phase1.automationEnabled && upgradeAutomation.length > 0"
        class="automation-grid"
      >
        <label
          v-for="item in upgradeAutomation"
          :key="item.id"
          class="toggle-label automation-item"
          :title="item.description"
        >
          <input
            type="checkbox"
            :checked="item.enabled"
            @change="onAutomationToggle(item.id, $event)"
          />
          {{ item.name }}
        </label>
      </div>
    </template>
  </section>
</template>

<style scoped>
.phase1-card {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.phase1-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 0.6rem;
}

.completion-block {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.7rem 0.8rem;
  border-radius: 0.75rem;
  border: 1px solid rgba(125, 255, 208, 0.32);
  background: rgba(30, 70, 60, 0.25);
}

.completion-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 0.5rem;
}

.summary-item {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  padding: 0.6rem 0.7rem;
  border-radius: 0.75rem;
  border: 1px solid rgba(120, 160, 255, 0.16);
  background: rgba(14, 22, 42, 0.6);
}

.summary-label {
  font-size: 0.72rem;
  color: var(--muted);
  letter-spacing: 0.08em;
}

.summary-value {
  font-size: 1.05rem;
  font-variant-numeric: tabular-nums;
}

.summary-sub {
  font-size: 0.7rem;
  color: var(--muted);
}

.phase1-time-note {
  margin: 0;
  font-size: 0.82rem;
  color: var(--muted);
}

.phase1-time-note .ok {
  color: var(--ok);
}

.section-title {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.6rem;
  flex-wrap: wrap;
  padding-top: 0.5rem;
  border-top: 1px dashed rgba(120, 160, 255, 0.16);
}

.section-title h4 {
  margin: 0;
  font-size: 0.92rem;
}

.section-title .muted {
  font-size: 0.72rem;
}

.exciter-grid,
.support-grid,
.resonance-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 0.55rem;
}

.mini-card {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0.6rem 0.7rem;
  border-radius: 0.7rem;
  border: 1px solid rgba(120, 160, 255, 0.16);
  background: rgba(14, 22, 42, 0.52);
}

.mini-card.activated {
  border-color: rgba(125, 255, 208, 0.35);
  box-shadow: inset 0 0 18px rgba(80, 200, 170, 0.12);
}

.mini-head {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.84rem;
}

.mini-head strong {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mini-symbol {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.7rem;
  height: 1.7rem;
  border-radius: 999px;
  background: rgba(110, 168, 255, 0.14);
  border: 1px solid rgba(110, 168, 255, 0.3);
  font-size: 0.82rem;
  font-weight: 700;
}

.mini-line {
  margin: 0;
  font-size: 0.74rem;
  color: var(--muted);
  line-height: 1.5;
}

.mini-reason {
  font-size: 0.7rem;
  color: var(--warn);
}

.mini-button {
  padding: 0.42rem 0.7rem;
  border-radius: 0.55rem;
  border: 1px solid rgba(110, 168, 255, 0.3);
  background: rgba(110, 168, 255, 0.12);
  color: var(--text);
  font-size: 0.76rem;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
}

.mini-button:hover:not(:disabled) {
  background: rgba(110, 168, 255, 0.24);
}

.mini-button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.pair-row,
.weak-row,
.ratio-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.cooling-card,
.preheat-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.6rem 0.7rem;
  border-radius: 0.7rem;
  border: 1px solid rgba(120, 160, 255, 0.16);
  background: rgba(14, 22, 42, 0.52);
}

.cooling-info {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
  font-size: 0.74rem;
}

.cooling-card .mini-button {
  align-self: flex-start;
}

.preheat-head {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
  font-size: 0.74rem;
}

.progress-track {
  height: 0.45rem;
  border-radius: 999px;
  background: rgba(110, 168, 255, 0.14);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(110, 168, 255, 0.8), rgba(125, 255, 208, 0.8));
  transition: width 0.25s ease;
}

.preheat-options {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 0.4rem;
}

.preheat-options .tuning-chip.selected {
  border-color: rgba(125, 255, 208, 0.5);
  background: rgba(125, 255, 208, 0.08);
}

.preheat-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.assembly-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
  gap: 0.5rem;
}

.stat-box {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  padding: 0.5rem 0.6rem;
  border-radius: 0.6rem;
  background: rgba(14, 22, 42, 0.6);
  border: 1px solid rgba(120, 160, 255, 0.12);
  font-size: 0.74rem;
  color: var(--muted);
}

.stat-box strong {
  font-size: 0.95rem;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.assembly-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
}

.assembly-actions .action-button {
  flex: 1 1 240px;
}

.tuning-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 0.4rem;
}

.tuning-chip {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.42rem 0.55rem;
  border-radius: 0.55rem;
  border: 1px solid rgba(120, 160, 255, 0.18);
  background: rgba(14, 22, 42, 0.52);
  color: var(--text);
  font-size: 0.75rem;
  cursor: pointer;
  text-align: left;
}

.tuning-chip:hover:not(:disabled) {
  border-color: rgba(125, 255, 208, 0.4);
}

.tuning-chip:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.tuning-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.reset-button {
  align-self: flex-start;
}

.automation-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.35rem;
}

.toggle-label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.78rem;
  cursor: pointer;
}

.automation-item {
  padding: 0.38rem 0.5rem;
  border-radius: 0.5rem;
  border: 1px solid rgba(120, 160, 255, 0.14);
  background: rgba(14, 22, 42, 0.45);
}
</style>
