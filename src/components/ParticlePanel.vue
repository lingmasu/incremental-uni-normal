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

      <div v-if="darkMatter" class="extra-row">
        <div class="extra-label">
          <span class="extra-kicker">额外</span>
          <strong>暗物质</strong>
          <span class="muted">不属于标准模型，但沿用 G1 分组</span>
        </div>
        <div class="extra-tile">
          <ParticleTile
            :particle="darkMatter"
            :group-id="groupByParticle.get(darkMatter.id) ?? 'G1'"
            category="dark"
            @unlock="emit('unlock', $event)"
          />
        </div>
      </div>

      <div class="sm-board">
        <div class="sm-main">
          <div class="sm-col-heads">
            <span class="sm-row-spacer"></span>
            <span>I</span>
            <span>II</span>
            <span>III</span>
          </div>

          <div class="sm-row">
            <span class="sm-row-label">夸克</span>
            <div class="sm-tiles">
              <ParticleTile
                v-for="particle in quarks"
                :key="particle.id"
                :particle="particle"
                :group-id="groupByParticle.get(particle.id) ?? ''"
                category="quark"
                @unlock="emit('unlock', $event)"
              />
            </div>
          </div>

          <div class="sm-row">
            <span class="sm-row-label">轻子</span>
            <div class="sm-tiles">
              <ParticleTile
                v-for="particle in leptons"
                :key="particle.id"
                :particle="particle"
                :group-id="groupByParticle.get(particle.id) ?? ''"
                category="lepton"
                @unlock="emit('unlock', $event)"
              />
            </div>
          </div>
        </div>

        <div class="sm-side sm-gauge">
          <div class="sm-side-head">规范玻色子</div>
          <div class="sm-side-tiles">
            <ParticleTile
              v-for="particle in gaugeBosons"
              :key="particle.id"
              :particle="particle"
              :group-id="groupByParticle.get(particle.id) ?? ''"
              category="gauge"
              @unlock="emit('unlock', $event)"
            />
          </div>
        </div>

        <div class="sm-side sm-scalar">
          <div class="sm-side-head">标量玻色子</div>
          <div class="sm-side-tiles">
            <ParticleTile
              v-for="particle in scalars"
              :key="particle.id"
              :particle="particle"
              :group-id="groupByParticle.get(particle.id) ?? ''"
              category="scalar"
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

.extra-row {
  display: flex;
  align-items: stretch;
  gap: 0.75rem;
  margin-top: 0.9rem;
  padding: 0.7rem;
  border-radius: var(--radius-sm);
  border: 1px dashed rgba(110, 168, 255, 0.35);
  background: rgba(110, 168, 255, 0.05);
}

.extra-label {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.15rem;
  min-width: 10rem;
}

.extra-kicker {
  color: var(--accent);
  font-size: 0.68rem;
  letter-spacing: 0.16em;
}

.extra-label strong {
  font-size: 0.95rem;
}

.extra-label .muted {
  font-size: 0.72rem;
}

.extra-tile {
  width: min(100%, 15rem);
  margin-left: auto;
}

.sm-board {
  display: grid;
  grid-template-columns: minmax(0, 3.1fr) minmax(0, 1.05fr) minmax(0, 0.85fr);
  gap: 0.75rem;
  margin-top: 0.9rem;
}

.sm-main {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 0;
}

.sm-col-heads {
  display: grid;
  grid-template-columns: 2.3rem repeat(3, minmax(0, 1fr));
  gap: 0.45rem;
  color: var(--muted);
  font-size: 0.68rem;
  letter-spacing: 0.14em;
  text-align: center;
}

.sm-row {
  display: grid;
  grid-template-columns: 2.3rem minmax(0, 1fr);
  gap: 0.45rem;
}

.sm-row-label {
  display: grid;
  place-items: center;
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  border-radius: 999px;
  background: rgba(110, 168, 255, 0.08);
  color: var(--muted);
  font-size: 0.68rem;
  letter-spacing: 0.18em;
}

.sm-tiles {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.45rem;
}

.sm-side {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  min-width: 0;
}

.sm-side-head {
  padding: 0.15rem 0;
  color: var(--muted);
  font-size: 0.68rem;
  letter-spacing: 0.1em;
  text-align: center;
}

.sm-side-tiles {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.45rem;
}

.sm-gauge .sm-side-tiles {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

@media (max-width: 980px) {
  .sm-board {
    grid-template-columns: minmax(0, 1fr);
  }

  .sm-side-tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .sm-tiles,
  .sm-side-tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .extra-row {
    flex-direction: column;
  }

  .extra-tile {
    width: 100%;
    margin-left: 0;
  }
}
</style>
