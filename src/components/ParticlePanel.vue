<script setup lang="ts">
import { computed } from 'vue'
import type { Decimals, Phase } from '../config'
import type { ParticleGroupSnapshot } from '../game/snapshot'

const props = defineProps<{
  groups: ParticleGroupSnapshot[]
  unlockedCount: number
  totalGroups: number
  particlesOpen: boolean
  phase: Phase
  decimals: Decimals
}>()

const emit = defineEmits<{ (event: 'unlock', particleId: string): void }>()

const totalParticleTypes = computed(() =>
  props.groups.reduce((sum, group) => sum + group.particles.length, 0),
)
const progressPercent = computed(() => {
  if (totalParticleTypes.value === 0) return '0%'
  return `${((props.unlockedCount / totalParticleTypes.value) * 100).toFixed(props.decimals)}%`
})
const completedGroups = computed(
  () => props.groups.filter((group) => group.state === 'completed').length,
)

function groupStateText(group: ParticleGroupSnapshot): string {
  if (group.state === 'completed') return '已完成'
  if (props.phase !== '0D') return '再加热后开放'
  if (group.state === 'current') return '当前开放'
  return '需先完成上一组'
}
</script>

<template>
  <section class="card particle-panel">
    <header class="card-head">
      <div>
        <h3>基本粒子</h3>
        <p class="muted panel-sub">按 G1 → G5 逐个解锁，解锁后自动产生；库存带入第 1 阶段。</p>
      </div>
      <span class="tag" :class="{ 'tag-ok': unlockedCount === totalParticleTypes }">
        已解锁 {{ unlockedCount }} / {{ totalParticleTypes }} 种
      </span>
    </header>

    <div class="progress-track" role="progressbar" :aria-valuenow="Math.round((unlockedCount / Math.max(totalParticleTypes, 1)) * 100)" aria-valuemin="0" aria-valuemax="100">
      <div class="progress-fill" :style="{ width: progressPercent }"></div>
    </div>
    <p class="progress-note muted">
      再加热完成进度：{{ progressPercent }} · 已完成组 {{ completedGroups }} / {{ totalGroups }}
    </p>

    <div v-if="!particlesOpen" class="locked-panel">
      <p>购买强核力后开放弦模凝聚与基本粒子界面。</p>
      <p class="muted">暗物质卡会在购买强核力后出现。</p>
    </div>

    <div v-else class="group-list">
      <article v-for="group in groups" :key="group.id" class="group-card" :class="`group-${group.state}`">
        <header class="group-head">
          <div>
            <h4>{{ group.name }}</h4>
            <p class="muted group-desc">{{ group.description }}</p>
          </div>
          <span class="tag" :class="{ 'tag-ok': group.state === 'completed', 'tag-warn': group.state === 'current' }">
            {{ groupStateText(group) }}
          </span>
        </header>

        <div class="particle-grid">
          <article
            v-for="particle in group.particles"
            :key="particle.id"
            class="particle-card"
            :class="{ unlocked: particle.unlocked, locked: !particle.unlocked && !particle.canUnlock }"
          >
            <div class="particle-head">
              <span class="particle-symbol">{{ particle.symbol }}</span>
              <div class="particle-title">
                <h5>{{ particle.name }}</h5>
                <span class="particle-amount">{{ particle.amount }}</span>
              </div>
            </div>

            <p class="particle-effect">{{ particle.effect }}</p>
            <p v-if="particle.unlocked" class="particle-rate">自动产生：{{ particle.autoRate }}</p>

            <div v-if="particle.unlocked" class="particle-foot">
              <span class="tag tag-ok">已解锁</span>
            </div>
            <div v-else class="particle-foot">
              <div class="particle-cost">
                <span>{{ particle.cost }} Eₚ</span>
                <span class="muted">+ 1 弦模</span>
              </div>
              <button
                type="button"
                class="unlock-button"
                :disabled="!particle.canUnlock"
                @click="emit('unlock', particle.id)"
              >
                解锁 +1,000
              </button>
              <p v-if="particle.reason" class="particle-reason">{{ particle.reason }}</p>
            </div>
          </article>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.panel-sub {
  margin: 0.3rem 0 0;
  font-size: 0.8rem;
}

.progress-track {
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

.progress-note {
  margin: 0.45rem 0 0;
  font-size: 0.78rem;
}

.locked-panel {
  margin-top: 1rem;
  padding: 1rem;
  border-radius: var(--radius-sm);
  border: 1px dashed var(--border);
  background: rgba(110, 168, 255, 0.04);
  font-size: 0.88rem;
}

.locked-panel p {
  margin: 0;
}

.locked-panel p + p {
  margin-top: 0.35rem;
}

.group-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-top: 1rem;
}

.group-card {
  padding: 0.9rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.02);
}

.group-current {
  border-color: rgba(110, 168, 255, 0.4);
  background: rgba(110, 168, 255, 0.05);
}

.group-completed {
  border-color: rgba(87, 214, 162, 0.32);
}

.group-locked {
  opacity: 0.7;
}

.group-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.group-head h4 {
  margin: 0;
  font-size: 0.95rem;
}

.group-desc {
  margin: 0.25rem 0 0;
  font-size: 0.78rem;
}

.particle-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 0.65rem;
  margin-top: 0.75rem;
}

.particle-card {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding: 0.7rem;
  border-radius: var(--radius-sm);
  border: 1px solid rgba(120, 160, 255, 0.14);
  background: rgba(5, 9, 18, 0.35);
}

.particle-card.unlocked {
  border-color: rgba(87, 214, 162, 0.28);
}

.particle-card.locked {
  opacity: 0.72;
}

.particle-head {
  display: flex;
  align-items: center;
  gap: 0.55rem;
}

.particle-symbol {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  background: linear-gradient(140deg, rgba(110, 168, 255, 0.35), rgba(169, 123, 255, 0.35));
  color: var(--text);
  font-weight: 700;
  font-size: 0.85rem;
}

.particle-title {
  display: flex;
  flex-direction: column;
}

.particle-title h5 {
  margin: 0;
  font-size: 0.88rem;
}

.particle-amount {
  font-size: 0.82rem;
  color: var(--accent);
  font-variant-numeric: tabular-nums;
}

.particle-effect {
  margin: 0;
  font-size: 0.74rem;
  color: var(--muted);
  line-height: 1.5;
}

.particle-rate {
  margin: 0;
  font-size: 0.74rem;
  color: var(--ok);
}

.particle-foot {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-top: auto;
}

.particle-cost {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.76rem;
  color: var(--accent);
  font-variant-numeric: tabular-nums;
}

.unlock-button {
  padding: 0.42rem 0.65rem;
  border-radius: 999px;
  border: 1px solid rgba(110, 168, 255, 0.4);
  background: rgba(110, 168, 255, 0.14);
  color: var(--text);
  font-size: 0.8rem;
  cursor: pointer;
}

.unlock-button:not(:disabled):hover {
  background: rgba(110, 168, 255, 0.26);
}

.unlock-button:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.particle-reason {
  margin: 0;
  font-size: 0.72rem;
  color: var(--warn);
}
</style>
