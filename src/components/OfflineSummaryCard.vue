<script setup lang="ts">
import { computed } from 'vue'
import type { Decimals } from '../config'
import type { OfflineSummary } from '../game/offline'
import { formatNumber } from '../utils/bigNumber'

const props = defineProps<{
  summary: OfflineSummary
  decimals: Decimals
  goalText: string
  phase1Active: boolean
}>()

const emit = defineEmits<{
  (event: 'dismiss'): void
}>()

const durationText = computed(() => formatDuration(props.summary.durationSeconds))
const energyText = computed(() => formatNumber(props.summary.energyGained, props.decimals))
const particleText = computed(() =>
  formatNumber(props.summary.totalParticlesGained, props.decimals),
)
const rollback = computed(() => !props.summary.applied)

function formatDuration(totalSeconds: number): string {
  const total = Math.max(0, Math.floor(totalSeconds))
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  const parts: string[] = []
  if (days > 0) parts.push(`${days} 天`)
  if (hours > 0) parts.push(`${hours} 小时`)
  if (minutes > 0) parts.push(`${minutes} 分`)
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds} 秒`)
  return parts.join(' ')
}
</script>

<template>
  <section
    class="card offline-card"
    :class="{ 'offline-warning': rollback }"
    :role="rollback ? 'alert' : 'status'"
  >
    <header class="card-head offline-head">
      <h3>{{ rollback ? '系统时间异常' : '离线收益' }}</h3>
      <button type="button" class="offline-close" aria-label="关闭离线提示" @click="emit('dismiss')">
        ×
      </button>
    </header>

    <template v-if="rollback">
      <p class="offline-lead">检测到系统时间回拨，本次不做离线结算，进度保持原样。</p>
    </template>
    <template v-else>
      <p class="offline-lead">
        你离开了 {{ durationText }}，获得 <strong>+{{ energyText }} Eₚ</strong>
        <template v-if="summary.totalParticlesGained.gt(0)">
          ，以及 <strong>+{{ particleText }}</strong> 个基本粒子
        </template>
        。
      </p>
      <div class="offline-tags">
        <span v-if="summary.gravityBonusApplied" class="offline-tag">引力加成 ×1.25</span>
        <span v-if="summary.completedPhase0" class="offline-tag">再加热已自动完成</span>
        <span v-if="summary.completedPhase1" class="offline-tag">第1阶段已自动完成</span>
        <span v-if="phase1Active" class="offline-tag offline-tag-muted">自动化暂未开放</span>
        <span v-else class="offline-tag offline-tag-muted">弦模与阶段进度离线冻结</span>
      </div>
      <p class="offline-note muted">
        <template v-if="phase1Active">
          离线期间不自动购买升级；激发线、重粒子与比例控制器继续结算。当前目标：{{ goalText }}
        </template>
        <template v-else>
          离线期间不自动购买、不自动凝聚弦模，也不推进再加热进度。当前目标：{{ goalText }}
        </template>
      </p>
    </template>
  </section>
</template>

<style scoped>
.offline-card {
  border-color: rgba(87, 214, 162, 0.35);
  background: linear-gradient(135deg, rgba(87, 214, 162, 0.12), rgba(15, 22, 38, 0.88));
}

.offline-warning {
  border-color: rgba(255, 207, 107, 0.42);
  background: linear-gradient(135deg, rgba(255, 207, 107, 0.12), rgba(15, 22, 38, 0.88));
}

.offline-head {
  align-items: center;
  margin-bottom: 0.5rem;
}

.offline-close {
  width: 1.7rem;
  height: 1.7rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--muted);
  font-size: 1rem;
  line-height: 1;
  cursor: pointer;
  transition:
    border-color 140ms ease,
    color 140ms ease;
}

.offline-close:hover {
  border-color: rgba(110, 168, 255, 0.45);
  color: var(--text);
}

.offline-lead {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.6;
}

.offline-lead strong {
  color: var(--ok);
  font-variant-numeric: tabular-nums;
}

.offline-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.6rem;
}

.offline-tag {
  display: inline-flex;
  align-items: center;
  padding: 0.16rem 0.55rem;
  border-radius: 999px;
  border: 1px solid rgba(87, 214, 162, 0.35);
  background: rgba(87, 214, 162, 0.1);
  color: var(--ok);
  font-size: 0.72rem;
}

.offline-tag-muted {
  border-color: var(--border);
  background: rgba(110, 168, 255, 0.08);
  color: var(--muted);
}

.offline-note {
  margin: 0.55rem 0 0;
  font-size: 0.78rem;
}
</style>
