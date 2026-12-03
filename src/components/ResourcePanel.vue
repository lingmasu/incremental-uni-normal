<script setup lang="ts">
import type { ResourceSnapshot } from '../game/snapshot'

defineProps<{ resources: ResourceSnapshot[] }>()
</script>

<template>
  <section class="card resource-card">
    <div class="resource-grid">
      <article v-for="resource in resources" :key="resource.id" class="resource-item">
        <span class="resource-symbol" aria-hidden="true">{{ resource.symbol }}</span>
        <div class="resource-body">
          <span class="resource-name">{{ resource.name }}</span>
          <strong class="resource-amount">{{ resource.amount }}</strong>
          <span v-if="resource.perSecond" class="resource-rate">{{ resource.perSecond }}</span>
          <span v-if="resource.detail" class="resource-detail">{{ resource.detail }}</span>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.resource-card {
  padding: 0.7rem 0.85rem;
}

.resource-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 0.6rem;
}

.resource-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.65rem 0.8rem;
  border-radius: var(--radius-sm);
  background: linear-gradient(135deg, rgba(125, 180, 255, 0.1), rgba(177, 140, 255, 0.04));
  border: 1px solid rgba(126, 168, 255, 0.16);
  overflow: hidden;
}

.resource-item::after {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  width: 3px;
  background: linear-gradient(180deg, var(--accent), var(--accent-2));
  opacity: 0.75;
}

.resource-symbol {
  display: grid;
  place-items: center;
  width: 2.4rem;
  height: 2.4rem;
  flex-shrink: 0;
  border-radius: 50%;
  font-weight: 700;
  color: #07101f;
  background: linear-gradient(140deg, var(--accent), var(--accent-2));
  box-shadow: 0 0 18px rgba(125, 180, 255, 0.3);
}

.resource-body {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
}

.resource-name {
  font-size: 0.72rem;
  color: var(--muted);
  letter-spacing: 0.12em;
}

.resource-amount {
  font-size: 1.25rem;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.resource-rate {
  font-size: 0.75rem;
  color: var(--ok);
  font-variant-numeric: tabular-nums;
}

.resource-detail {
  font-size: 0.72rem;
  color: var(--muted);
}
</style>
