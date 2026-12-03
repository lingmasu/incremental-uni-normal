<script setup lang="ts">
import { computed } from 'vue'
import type { Decimals, ParticleId, Phase } from '../config'
import type { ParticleGroupSnapshot, ParticleSnapshot } from '../game/snapshot'
import ParticleTile from './ParticleTile.vue'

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
const currentGroup = computed(
  () => props.groups.find((group) => group.state === 'current') ?? null,
)

const allParticles = computed(() => props.groups.flatMap((group) => group.particles))
const particleById = computed(() => {
  const map = new Map<ParticleId, ParticleSnapshot>()
  for (const particle of allParticles.value) map.set(particle.id, particle)
  return map
})
const groupByParticle = computed(() => {
  const map = new Map<ParticleId, string>()
  for (const group of props.groups) {
    for (const particle of group.particles) map.set(particle.id, group.id)
  }
  return map
})

function pick(ids: ParticleId[]): ParticleSnapshot[] {
  return ids
    .map((id) => particleById.value.get(id))
    .filter((particle): particle is ParticleSnapshot => particle !== undefined)
}

const quarkIds: ParticleId[] = ['up', 'charm', 'top', 'down', 'strange', 'bottom']
const leptonIds: ParticleId[] = [
  'electron',
  'muon',
  'tau',
  'electronNeutrino',
  'muonNeutrino',
  'tauNeutrino',
]
const gaugeIds: ParticleId[] = ['gluon', 'photon', 'Z', 'W']
const scalarIds: ParticleId[] = ['higgs']

const quarks = computed(() => pick(quarkIds))
const leptons = computed(() => pick(leptonIds))
const gaugeBosons = computed(() => pick(gaugeIds))
const scalars = computed(() => pick(scalarIds))
const darkMatter = computed(() => particleById.value.get('darkMatter') ?? null)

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
        <p class="muted panel-sub">
          标准模型 17 种基本粒子 + 暗物质；按 G1 → G5 逐个解锁，解锁后自动产生，库存带入第 1 阶段。
        </p>
      </div>
      <span class="tag" :class="{ 'tag-ok': unlockedCount === totalParticleTypes }">
        已解锁 {{ unlockedCount }} / {{ totalParticleTypes }} 种
      </span>
    </header>

    <div
      class="progress-track"
      role="progressbar"
      :aria-valuenow="Math.round((unlockedCount / Math.max(totalParticleTypes, 1)) * 100)"
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <div class="progress-fill" :style="{ width: progressPercent }"></div>
    </div>
    <p class="progress-note muted">
      再加热完成进度：{{ progressPercent }} · 已完成组 {{ completedGroups }} / {{ totalGroups }}
    </p>

    <div v-if="!particlesOpen" class="locked-panel">
      <p>购买强核力后开放弦模凝聚与基本粒子界面。</p>
      <p class="muted">暗物质卡会在购买强核力后出现。</p>
    </div>

    <div v-else class="model-wrap">
      <div class="group-strip">
        <div
          v-for="group in groups"
          :key="group.id"
          class="group-chip"
          :class="`state-${group.state}`"
          :title="group.description"
        >
          <strong>{{ group.id }}</strong>
          <span>{{ groupStateText(group) }}</span>
        </div>
      </div>

      <p class="group-hint">
        <template v-if="currentGroup">
          <strong>{{ currentGroup.name }}</strong>
          <span class="muted"> · {{ currentGroup.description }}</span>
        </template>
        <template v-else-if="unlockedCount === totalParticleTypes">
          <strong>全部 18 种基本粒子已解锁</strong>
        </template>
        <template v-else>
          <strong>再加热后按 G1 → G5 开放</strong>
        </template>
      </p>

      <div class="sm-board">
        <div class="sm-col-heads">
          <span>I</span>
          <span>II</span>
          <span>III</span>
        </div>

        <div class="sm-row-label label-quark">夸克</div>
        <ParticleTile
          v-for="(particle, index) in quarks"
          :key="particle.id"
          class="sm-tile"
          :class="`cell-q${index}`"
          :particle="particle"
          :group-id="groupByParticle.get(particle.id) ?? ''"
          category="quark"
          @unlock="emit('unlock', $event)"
        />

        <div class="sm-row-label label-lepton">轻子</div>
        <ParticleTile
          v-for="(particle, index) in leptons"
          :key="particle.id"
          class="sm-tile"
          :class="`cell-l${index}`"
          :particle="particle"
          :group-id="groupByParticle.get(particle.id) ?? ''"
          category="lepton"
          @unlock="emit('unlock', $event)"
        />

        <div class="sm-side-head head-gauge">规范玻色子</div>
        <ParticleTile
          v-for="(particle, index) in gaugeBosons"
          :key="particle.id"
          class="sm-tile"
          :class="`cell-g${index}`"
          :particle="particle"
          :group-id="groupByParticle.get(particle.id) ?? ''"
          category="gauge"
          @unlock="emit('unlock', $event)"
        />

        <div class="sm-side-head head-scalar">标量玻色子</div>
        <ParticleTile
          v-for="particle in scalars"
          :key="particle.id"
          class="sm-tile cell-higgs"
          :particle="particle"
          :group-id="groupByParticle.get(particle.id) ?? ''"
          category="scalar"
          @unlock="emit('unlock', $event)"
        />

        <div v-if="darkMatter" class="sm-dark">
          <div class="sm-dark-label">
            <span class="extra-kicker">额外</span>
            <strong>暗物质</strong>
            <span class="muted">沿用 G1 分组</span>
          </div>
          <div class="sm-dark-tile">
            <ParticleTile
              :particle="darkMatter"
              :group-id="groupByParticle.get(darkMatter.id) ?? 'G1'"
              category="dark"
              @unlock="emit('unlock', $event)"
            />
          </div>
        </div>
      </div>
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

.model-wrap {
  margin-top: 1rem;
}

.group-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.group-chip {
  display: flex;
  align-items: baseline;
  gap: 0.35rem;
  padding: 0.22rem 0.55rem;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.03);
  color: var(--muted);
  font-size: 0.68rem;
}

.group-chip strong {
  color: var(--text);
  font-size: 0.72rem;
}

.group-chip.state-current {
  border-color: rgba(255, 207, 107, 0.45);
  background: rgba(255, 207, 107, 0.1);
  color: var(--warn);
}

.group-chip.state-completed {
  border-color: rgba(87, 214, 162, 0.35);
  background: rgba(87, 214, 162, 0.08);
  color: var(--ok);
}

.group-hint {
  margin: 0.6rem 0 0;
  font-size: 0.78rem;
  line-height: 1.5;
}

/* 标准模型式排版：左侧夸克／轻子，右侧规范玻色子 2×2 + 标量玻色子，暗物质落在右下角 */
.sm-board {
  display: grid;
  grid-template-columns: 2.1rem repeat(3, minmax(0, 1fr)) repeat(2, minmax(0, 1fr)) minmax(0, 1fr);
  grid-template-rows: auto auto auto auto auto;
  gap: 0.45rem;
  margin-top: 0.9rem;
  align-items: stretch;
}

.sm-col-heads {
  grid-column: 2 / 5;
  grid-row: 1;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.45rem;
  color: var(--muted);
  font-size: 0.68rem;
  letter-spacing: 0.14em;
  text-align: center;
}

.sm-row-label {
  display: grid;
  place-items: center;
  writing-mode: vertical-rl;
  border-radius: 999px;
  background: rgba(110, 168, 255, 0.08);
  color: var(--muted);
  font-size: 0.68rem;
  letter-spacing: 0.18em;
}

.label-quark {
  grid-column: 1;
  grid-row: 2 / 4;
}

.label-lepton {
  grid-column: 1;
  grid-row: 4 / 6;
}

.sm-side-head {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  font-size: 0.68rem;
  letter-spacing: 0.1em;
  text-align: center;
}

.head-gauge {
  grid-column: 5 / 7;
  grid-row: 1;
}

.head-scalar {
  grid-column: 7;
  grid-row: 1;
}

/* 桌面端：每张卡显式落在标准模型网格上，保证左右行高一致 */
.cell-q0 { grid-column: 2; grid-row: 2; }
.cell-q1 { grid-column: 3; grid-row: 2; }
.cell-q2 { grid-column: 4; grid-row: 2; }
.cell-q3 { grid-column: 2; grid-row: 3; }
.cell-q4 { grid-column: 3; grid-row: 3; }
.cell-q5 { grid-column: 4; grid-row: 3; }

.cell-l0 { grid-column: 2; grid-row: 4; }
.cell-l1 { grid-column: 3; grid-row: 4; }
.cell-l2 { grid-column: 4; grid-row: 4; }
.cell-l3 { grid-column: 2; grid-row: 5; }
.cell-l4 { grid-column: 3; grid-row: 5; }
.cell-l5 { grid-column: 4; grid-row: 5; }

.cell-g0 { grid-column: 5; grid-row: 2; }
.cell-g1 { grid-column: 6; grid-row: 2; }
.cell-g2 { grid-column: 5; grid-row: 3; }
.cell-g3 { grid-column: 6; grid-row: 3; }

.cell-higgs {
  grid-column: 7;
  grid-row: 2 / 4;
}

.sm-tile {
  height: 100%;
}

.sm-dark {
  grid-column: 5 / 8;
  grid-row: 4 / 6;
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.6rem 0.7rem;
  border-radius: var(--radius-sm);
  border: 1px dashed rgba(110, 168, 255, 0.35);
  background: rgba(110, 168, 255, 0.05);
}

.sm-dark-label {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 6.5rem;
}

.sm-dark-label .muted {
  font-size: 0.72rem;
}

.extra-kicker {
  color: var(--accent);
  font-size: 0.68rem;
  letter-spacing: 0.16em;
}

.sm-dark-tile {
  flex: 1;
  min-width: 0;
}

@media (max-width: 900px) {
  .sm-board {
    grid-template-columns: 1.9rem repeat(3, minmax(0, 1fr));
    grid-template-rows: none;
  }

  .sm-col-heads {
    grid-column: 2 / 5;
    grid-row: 1;
  }

  .label-quark {
    grid-column: 1;
    grid-row: 2 / 4;
  }

  .label-lepton {
    grid-column: 1;
    grid-row: 4 / 6;
  }

  .head-gauge {
    grid-column: 2 / 4;
    grid-row: 6;
  }

  .head-scalar {
    grid-column: 4;
    grid-row: 6;
  }

  .cell-g0 { grid-column: 2; grid-row: 7; }
  .cell-g1 { grid-column: 3; grid-row: 7; }
  .cell-g2 { grid-column: 2; grid-row: 8; }
  .cell-g3 { grid-column: 3; grid-row: 8; }

  .cell-higgs {
    grid-column: 4;
    grid-row: 7 / 9;
  }

  .sm-dark {
    grid-column: 1 / 5;
    grid-row: 9;
  }
}

@media (max-width: 560px) {
  .sm-board {
    grid-template-columns: 1.7rem repeat(3, minmax(0, 1fr));
  }

  .sm-dark {
    flex-direction: column;
    align-items: stretch;
  }

  .sm-dark-label {
    min-width: 0;
  }
}
</style>
