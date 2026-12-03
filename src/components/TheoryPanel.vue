<script setup lang="ts">
import type { UpgradeSnapshot, TheorySnapshot } from '../game/snapshot'

defineProps<{
  theory: TheorySnapshot[]
  curvatureUpgrades: UpgradeSnapshot[]
}>()

const emit = defineEmits<{
  (event: 'buy-force', action: 'gravity' | 'strongForce'): void
  (event: 'buy-upgrade', upgradeId: string): void
}>()

function upgradeButtonLabel(upgrade: UpgradeSnapshot): string {
  if (upgrade.maxed) return '已满级'
  if (!upgrade.unlocked) return '未开放'
  return '购买'
}
</script>

<template>
  <section class="card theory-panel">
    <header class="card-head">
      <div>
        <h3>理论</h3>
        <p class="muted panel-sub">第0阶段可用：引力、强核力。弱核力与电磁力将在第1阶段点亮。</p>
      </div>
    </header>

    <div class="force-list">
      <article v-for="force in theory" :key="force.id" class="force-card" :class="{ unlocked: force.unlocked }">
        <header class="force-head">
          <div>
            <h4>{{ force.name }}</h4>
            <p class="force-state">{{ force.stateText }}</p>
          </div>
          <span class="tag" :class="force.unlocked ? 'tag-ok' : ''">
            {{ force.unlocked ? '已点亮' : '未点亮' }}
          </span>
        </header>

        <dl class="force-info">
          <div>
            <dt>被动</dt>
            <dd>{{ force.passive }}</dd>
          </div>
          <div>
            <dt>关联</dt>
            <dd>{{ force.related }}</dd>
          </div>
        </dl>

        <div v-if="force.buy" class="force-buy">
          <div class="force-cost">
            <span>价格：{{ force.buy.cost }} Eₚ</span>
            <span v-if="force.buy.reason" class="reason">{{ force.buy.reason }}</span>
          </div>
          <button
            type="button"
            class="buy-button"
            :disabled="!force.buy.canBuy"
            @click="emit('buy-force', force.buy.action)"
          >
            {{ force.buy.label }}
          </button>
        </div>

        <div v-if="force.id === 'gravity' && curvatureUpgrades.length > 0" class="curvature-block">
          <div class="curvature-head">
            <h5>时空曲率</h5>
            <span class="muted">每级使时间流速与能量产量 ×10</span>
          </div>
          <article
            v-for="upgrade in curvatureUpgrades"
            :key="upgrade.id"
            class="curvature-row"
            :class="{ locked: !upgrade.unlocked, maxed: upgrade.maxed }"
          >
            <div class="curvature-info">
              <strong>{{ upgrade.name }} Lv.{{ upgrade.level }} / {{ upgrade.maxLevel }}</strong>
              <span class="curvature-cost">价格：{{ upgrade.cost }} Eₚ</span>
              <span v-if="upgrade.reason" class="reason">{{ upgrade.reason }}</span>
            </div>
            <button
              type="button"
              class="buy-button"
              :disabled="!upgrade.canBuy"
              @click="emit('buy-upgrade', upgrade.id)"
            >
              {{ upgradeButtonLabel(upgrade) }}
            </button>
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

.force-list {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.force-card {
  padding: 0.9rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.02);
}

.force-card.unlocked {
  border-color: rgba(87, 214, 162, 0.3);
}

.force-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.force-head h4 {
  margin: 0;
  font-size: 1rem;
}

.force-state {
  margin: 0.2rem 0 0;
  font-size: 0.78rem;
  color: var(--muted);
}

.force-info {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin: 0.65rem 0 0;
}

.force-info > div {
  display: grid;
  grid-template-columns: 3rem minmax(0, 1fr);
  gap: 0.6rem;
  font-size: 0.8rem;
}

.force-info dt {
  color: var(--muted);
}

.force-info dd {
  margin: 0;
  color: var(--text);
  line-height: 1.5;
}

.force-buy {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-top: 0.75rem;
  padding-top: 0.7rem;
  border-top: 1px dashed rgba(120, 160, 255, 0.14);
}

.force-cost {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  font-size: 0.82rem;
  color: var(--accent);
  font-variant-numeric: tabular-nums;
}

.reason {
  font-size: 0.74rem;
  color: var(--warn);
}

.buy-button {
  flex-shrink: 0;
  min-width: 5.5rem;
  padding: 0.5rem 0.9rem;
  border-radius: 999px;
  border: 1px solid rgba(110, 168, 255, 0.4);
  background: rgba(110, 168, 255, 0.12);
  color: var(--text);
  font-size: 0.85rem;
  cursor: pointer;
}

.buy-button:not(:disabled):hover {
  background: rgba(110, 168, 255, 0.25);
}

.buy-button:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.curvature-block {
  margin-top: 0.8rem;
  padding-top: 0.75rem;
  border-top: 1px dashed rgba(120, 160, 255, 0.14);
}

.curvature-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.curvature-head h5 {
  margin: 0;
  font-size: 0.88rem;
}

.curvature-head .muted {
  font-size: 0.74rem;
}

.curvature-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.6rem 0.7rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: rgba(110, 168, 255, 0.05);
}

.curvature-row.locked {
  opacity: 0.6;
}

.curvature-row.maxed {
  border-color: rgba(87, 214, 162, 0.35);
}

.curvature-info {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  font-size: 0.8rem;
}

.curvature-cost {
  color: var(--accent);
  font-variant-numeric: tabular-nums;
}
</style>
