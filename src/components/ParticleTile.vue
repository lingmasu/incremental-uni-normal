<script setup lang="ts">
import type { ParticleSnapshot } from '../game/snapshot'

type ParticleCategory = 'quark' | 'lepton' | 'gauge' | 'scalar' | 'dark'

defineProps<{
  particle: ParticleSnapshot
  groupId: string
  category: ParticleCategory
}>()

const emit = defineEmits<{ (event: 'unlock', particleId: string): void }>()
</script>

<template>
  <article
    class="particle-tile"
    :class="[
      `cat-${category}`,
      { unlocked: particle.unlocked, locked: !particle.unlocked && !particle.canUnlock },
    ]"
  >
    <div class="tile-top">
      <span class="tile-symbol">{{ particle.symbol }}</span>
      <span class="tile-group">{{ groupId }}</span>
    </div>

    <strong class="tile-name">{{ particle.name }}</strong>
    <span class="tile-amount">{{ particle.amount }}</span>
    <p class="tile-effect" :title="particle.effect">{{ particle.effect }}</p>

    <div v-if="particle.unlocked" class="tile-foot">
      <span class="tile-rate">{{ particle.autoRate }}</span>
      <span class="tag tag-ok">已解锁</span>
    </div>
    <div v-else class="tile-foot">
      <span class="tile-cost">{{ particle.cost }} Eₚ <em>+ 1 弦模</em></span>
      <button
        type="button"
        class="unlock-button"
        :disabled="!particle.canUnlock"
        @click="emit('unlock', particle.id)"
      >
        解锁
      </button>
      <span v-if="particle.reason" class="tile-reason">{{ particle.reason }}</span>
    </div>
  </article>
</template>

<style scoped>
.particle-tile {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
  padding: 0.55rem 0.6rem;
  border-radius: 12px;
  border: 1px solid rgba(120, 160, 255, 0.18);
  background: rgba(5, 9, 18, 0.42);
  transition:
    border-color 160ms ease,
    transform 160ms ease,
    opacity 160ms ease;
}

.particle-tile.unlocked {
  border-color: rgba(87, 214, 162, 0.38);
}

.particle-tile.locked {
  opacity: 0.68;
}

.tile-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
}

.tile-symbol {
  display: grid;
  place-items: center;
  width: 1.9rem;
  height: 1.9rem;
  border-radius: 50%;
  font-weight: 700;
  font-size: 0.9rem;
  color: #07101f;
  background: linear-gradient(140deg, #9dbdff, #b28dff);
}

.tile-group {
  padding: 0.05rem 0.35rem;
  border-radius: 999px;
  border: 1px solid rgba(120, 160, 255, 0.24);
  color: var(--muted);
  font-size: 0.62rem;
  letter-spacing: 0.06em;
}

.tile-name {
  font-size: 0.82rem;
  line-height: 1.3;
}

.tile-amount {
  color: var(--accent);
  font-size: 0.95rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.tile-effect {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 0.68rem;
  line-height: 1.45;
  color: var(--muted);
}

.tile-foot {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin-top: auto;
  padding-top: 0.25rem;
}

.tile-rate {
  font-size: 0.68rem;
  color: var(--ok);
  font-variant-numeric: tabular-nums;
}

.tile-cost {
  font-size: 0.68rem;
  color: var(--accent);
  font-variant-numeric: tabular-nums;
}

.tile-cost em {
  font-style: normal;
  color: var(--muted);
}

.unlock-button {
  padding: 0.3rem 0.55rem;
  border-radius: 999px;
  border: 1px solid rgba(110, 168, 255, 0.4);
  background: rgba(110, 168, 255, 0.14);
  color: var(--text);
  font-size: 0.74rem;
  cursor: pointer;
}

.unlock-button:not(:disabled):hover {
  background: rgba(110, 168, 255, 0.28);
}

.unlock-button:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.tile-reason {
  font-size: 0.65rem;
  color: var(--warn);
}

/* 参考标准模型图：夸克紫、轻子绿、规范玻色子橙、标量玻色子黄 */
.cat-quark {
  border-color: rgba(169, 123, 255, 0.4);
  background: linear-gradient(180deg, rgba(169, 123, 255, 0.13), rgba(5, 9, 18, 0.4));
}

.cat-quark .tile-symbol {
  background: linear-gradient(140deg, #c7a6ff, #8f6bff);
}

.cat-lepton {
  border-color: rgba(87, 214, 162, 0.4);
  background: linear-gradient(180deg, rgba(87, 214, 162, 0.1), rgba(5, 9, 18, 0.4));
}

.cat-lepton .tile-symbol {
  background: linear-gradient(140deg, #9dffd0, #57d6a2);
}

.cat-gauge {
  border-color: rgba(255, 157, 107, 0.42);
  background: linear-gradient(180deg, rgba(255, 157, 107, 0.11), rgba(5, 9, 18, 0.4));
}

.cat-gauge .tile-symbol {
  background: linear-gradient(140deg, #ffc9a3, #ff9d6b);
}

.cat-scalar {
  border-color: rgba(255, 207, 107, 0.45);
  background: linear-gradient(180deg, rgba(255, 207, 107, 0.12), rgba(5, 9, 18, 0.4));
}

.cat-scalar .tile-symbol {
  background: linear-gradient(140deg, #ffe6a3, #ffcf6b);
}

.cat-dark {
  border-style: dashed;
  border-color: rgba(110, 168, 255, 0.5);
  background: linear-gradient(180deg, rgba(110, 168, 255, 0.12), rgba(5, 9, 18, 0.45));
}

.cat-dark .tile-symbol {
  background: linear-gradient(140deg, #9dbdff, #6ea8ff);
}
</style>
