<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useGameStore } from './stores/game'
import { PARTICLE_DEF_MAP, PARTICLE_GROUPS, STAGE0, groupOfParticle } from './config/stage0'
import {
  completedGroupCount,
  cosmicTimeLabel,
  curvaturePrice,
  currentGroupIndex,
  darkMatterMultiplier,
  energyPerSecond,
  hasStrongForce,
  particleRatePerSecond,
  remainingStringModes,
  scaleLabel,
  stageGoal,
  strongForceAvailable,
  timeScale,
  totalParticles,
  unlockedCount,
} from './game/stage0'
import type { Decimals, ParticleId, Phase } from './game/types'
import { formatDecimal, formatDuration } from './utils/bignum'

type Tab = 'main' | 'particles' | 'theory'

const PHASE_LABELS: Record<Phase, string> = {
  '0A': '0A 奇点',
  '0B': '0B 膨胀启动',
  '0C': '0C 空间暴胀',
  '0D': '0D 再加热',
  complete: '再加热完成',
}

const store = useGameStore()
const tab = ref<Tab>('main')
const settingsOpen = ref(false)
const resetOpen = ref(false)
const resetCancel = ref<HTMLButtonElement | null>(null)
const importInput = ref<HTMLInputElement | null>(null)

let frame = 0
let lastFrame = 0
let noticeTimer: ReturnType<typeof setTimeout> | null = null

onMounted(() => {
  store.load()
  frame = requestAnimationFrame(loop)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  if (noticeTimer !== null) clearTimeout(noticeTimer)
})

function loop(now: number) {
  if (lastFrame === 0) lastFrame = now
  const delta = now - lastFrame
  lastFrame = now
  store.tick(delta)
  frame = requestAnimationFrame(loop)
}

watch(
  () => store.notice,
  (value) => {
    if (!value) return
    if (noticeTimer !== null) clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => {
      store.notice = ''
    }, 4000)
  },
)

watch(resetOpen, async (open) => {
  if (!open) return
  await nextTick()
  resetCancel.value?.focus()
})

const decimals = computed(() => store.game.settings.decimals)
const phase = computed(() => store.game.phase)
const phaseLabel = computed(() => PHASE_LABELS[phase.value])
const goalText = computed(() => stageGoal(phase.value))
const cosmicTime = computed(() => cosmicTimeLabel(store.game))
const scaleText = computed(() => scaleLabel(store.game))
const timeScaleValue = computed(() => timeScale(store.game))
const energyRate = computed(() => energyPerSecond(store.game))
const particleRate = computed(() => particleRatePerSecond(store.game))
const darkBonus = computed(() => darkMatterMultiplier(store.game))
const remainingModes = computed(() => remainingStringModes(store.game))
const unlockedN = computed(() => unlockedCount(store.game))
const completedGroups = computed(() => completedGroupCount(store.game))
const currentGroup = computed(() => currentGroupIndex(store.game))
const totalParticlesText = computed(() => fmt(totalParticles(store.game)))
const strongForceOpen = computed(() => hasStrongForce(phase.value))
const darkMatterUnlocked = computed(() => store.game.unlockedParticles.darkMatter)
const curvatureCost = computed(() => curvaturePrice(store.game))
const nextCurvatureLevel = computed(() => Math.min(store.game.compressionLevel + 1, STAGE0.curvatureMax))

const canGravity = computed(
  () => phase.value === '0A' && !store.game.gravityUnlocked && store.game.energy.gte(STAGE0.gravityCost),
)
const canExpansion = computed(
  () => phase.value === '0A' && store.game.gravityUnlocked && store.game.energy.gte(STAGE0.expansionCost),
)
const canCurvature = computed(
  () =>
    phase.value === '0B' &&
    store.game.compressionLevel < STAGE0.curvatureMax &&
    store.game.energy.gte(curvatureCost.value),
)
const canStrongForce = computed(
  () => strongForceAvailable(store.game) && store.game.energy.gte(STAGE0.strongForceCost),
)
const canInflation = computed(
  () =>
    phase.value === '0C' &&
    store.game.inflationLevel < 1 &&
    store.game.energy.gte(STAGE0.inflationCost),
)
const canCondense = computed(
  () =>
    strongForceOpen.value && remainingModes.value > 0 && store.game.energy.gte(STAGE0.stringModeCost),
)

const hasAffordableParticle = computed(() => {
  if (phase.value !== '0D' || store.game.stringModes < 1) return false
  const group = PARTICLE_GROUPS.find((item) => item.index === currentGroup.value)
  if (!group) return false
  return group.members.some((id) => !store.game.unlockedParticles[id]) && store.game.energy.gte(group.price)
})

const elapsedText = computed(() => {
  if (store.game.stage0CompletedAt === null) return '—'
  return formatDuration((store.game.stage0CompletedAt - store.game.createdAt) / 1000)
})

function fmt(value: Parameters<typeof formatDecimal>[0]): string {
  return formatDecimal(value, decimals.value)
}

function pct(ratio: number): string {
  return `${(ratio * 100).toFixed(decimals.value)}%`
}

function defOf(id: ParticleId) {
  return PARTICLE_DEF_MAP[id]
}

function groupPrice(id: ParticleId) {
  return groupOfParticle(id).price
}

function isUnlocked(id: ParticleId): boolean {
  return store.game.unlockedParticles[id]
}

function canUnlock(id: ParticleId): boolean {
  return (
    phase.value === '0D' &&
    !isUnlocked(id) &&
    groupOfParticle(id).index === currentGroup.value &&
    store.game.stringModes >= 1 &&
    store.game.energy.gte(groupPrice(id))
  )
}

function groupStatus(group: (typeof PARTICLE_GROUPS)[number]): string {
  if (group.members.every((id) => store.game.unlockedParticles[id])) return '已完成'
  if (phase.value !== '0D') return '进入 0D 后开放'
  if (group.index === currentGroup.value) return '当前组'
  return '未开放'
}

function groupBadgeClass(group: (typeof PARTICLE_GROUPS)[number]): string {
  if (group.members.every((id) => store.game.unlockedParticles[id])) return 'badge ok'
  if (group.index === currentGroup.value && phase.value === '0D') return 'badge now'
  return 'badge'
}

function manualSave() {
  store.save()
  store.notice = '已手动保存'
}

function exportSave() {
  const blob = new Blob([store.exportText()], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `incremental-uni-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`
  link.click()
  URL.revokeObjectURL(url)
}

async function onImportFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!window.confirm('导入存档会覆盖当前进度，确定继续？')) return
  const text = await file.text()
  store.importText(text)
}

function onAutoSaveChange(event: Event) {
  store.setAutoSave((event.target as HTMLInputElement).checked)
}

function onDecimalsChange(event: Event) {
  store.setDecimals(Number((event.target as HTMLSelectElement).value) as Decimals)
}

function confirmHardReset() {
  store.hardReset()
  resetOpen.value = false
  settingsOpen.value = false
}

const theoryForces = computed(() => [
  {
    key: 'gravity',
    name: '引力',
    unlocked: store.game.gravityUnlocked,
    effect: '离线产量按在线产量的 125% 结算。',
  },
  {
    key: 'strong',
    name: '强核力',
    unlocked: strongForceOpen.value,
    effect: '开放弦模凝聚与基本粒子界面；第 1 阶段核子装配能量成本 −10%。',
  },
  { key: 'weak', name: '弱核力', unlocked: false, effect: '第 1 阶段 1B 点亮。' },
  { key: 'em', name: '电磁力', unlocked: false, effect: '第 1 阶段 1B 点亮。' },
])
</script>

<template>
  <main class="shell">
    <div class="topbar">
      <header>
        <h1>增量宇宙 <span class="tag">阶段 0 · {{ phaseLabel }}</span></h1>
        <p class="sub">从奇点到再加热 · 宇宙时间 {{ cosmicTime }}</p>
      </header>
      <button class="ghost" @click="settingsOpen = true">设置</button>
    </div>

    <div v-if="store.offlineSummary" class="banner offline">
      <span>{{ store.offlineSummary.message }}</span>
      <button class="ghost" @click="store.dismissOffline()">知道了</button>
    </div>
    <div v-if="store.loadError" class="banner error">
      <span>{{ store.loadError }}</span>
      <button class="ghost" @click="store.loadError = ''">关闭</button>
    </div>
    <div v-if="store.notice" class="banner info">
      <span>{{ store.notice }}</span>
    </div>

    <nav class="tabs">
      <button :class="{ active: tab === 'main' }" @click="tab = 'main'">主界面</button>
      <button :class="{ active: tab === 'particles' }" @click="tab = 'particles'">
        基本粒子
        <span v-if="hasAffordableParticle" class="dot">可解锁</span>
      </button>
      <button :class="{ active: tab === 'theory' }" @click="tab = 'theory'">理论</button>
    </nav>

    <template v-if="tab === 'main'">
      <section class="panel energy">
        <div>
          <p class="label">能量</p>
          <p class="value">{{ store.energyText }} <span class="unit">Eₚ</span></p>
          <p class="muted small">产量 {{ fmt(energyRate) }} Eₚ/秒</p>
        </div>
        <div class="right muted small">
          <p>时间流速 v = {{ fmt(timeScaleValue) }} tₚ/秒</p>
          <p>宇宙尺度 a = {{ scaleText }}</p>
        </div>
      </section>

      <section v-if="phase === 'complete'" class="panel complete">
        <h2>再加热完成</h2>
        <p class="big">18 种基本粒子已全部产生，首个完成的组：G1 暗物质。</p>
        <dl class="stats">
          <div><dt>总耗时</dt><dd>{{ elapsedText }}</dd></div>
          <div><dt>总粒子数</dt><dd>{{ totalParticlesText }}</dd></div>
          <div><dt>已解锁粒子</dt><dd>18 / 18</dd></div>
          <div><dt>完成组</dt><dd>{{ completedGroups }} / 5</dd></div>
        </dl>
        <p class="muted small">第 1 阶段尚未实现；当前版本止于再加热完成。粒子库存已保留在存档中。</p>
      </section>

      <div class="grid">
        <section class="panel">
          <h2>阶段目标</h2>
          <p>{{ goalText }}</p>
          <template v-if="phase === '0C'">
            <p class="muted small">再加热进度 {{ pct(store.game.reheatProgress.toNumber()) }}</p>
            <div class="bar"><i :style="{ width: pct(store.game.reheatProgress.toNumber()) }"></i></div>
          </template>
          <template v-if="phase === '0D'">
            <p class="muted small">
              粒子 {{ unlockedN }} / 18 · 完成组 {{ completedGroups }} / 5 · 总粒子 {{ totalParticlesText }}
            </p>
            <div class="bar"><i :style="{ width: pct(unlockedN / 18) }"></i></div>
          </template>
        </section>

        <section class="panel">
          <h2>升级</h2>
          <div class="upgrade-list">
            <article class="upgrade" :class="{ done: store.game.gravityUnlocked }">
              <div class="info">
                <h3>引力</h3>
                <p class="muted small effect">解锁宇宙膨胀；离线产量按在线产量的 125% 结算。</p>
              </div>
              <div class="act">
                <span class="cost">{{ fmt(STAGE0.gravityCost) }} Eₚ</span>
                <span v-if="store.game.gravityUnlocked" class="badge ok">已购买</span>
                <button v-else :disabled="!canGravity" @click="store.buyGravity()">购买</button>
              </div>
            </article>

            <article class="upgrade" :class="{ done: phase !== '0A' }">
              <div class="info">
                <h3>宇宙膨胀</h3>
                <p class="muted small effect">启动后 v = 0.1 tₚ/秒，进入 0B；能量产量变为 10×v Eₚ/秒。</p>
              </div>
              <div class="act">
                <span class="cost">{{ fmt(STAGE0.expansionCost) }} Eₚ</span>
                <span v-if="phase !== '0A'" class="badge ok">已购买</span>
                <button v-else :disabled="!canExpansion" @click="store.buyExpansion()">购买</button>
              </div>
            </article>

            <article class="upgrade" :class="{ done: store.game.compressionLevel >= STAGE0.curvatureMax }">
              <div class="info">
                <h3>时空曲率 <span class="badge">Lv {{ store.game.compressionLevel }} / {{ STAGE0.curvatureMax }}</span></h3>
                <p class="muted small effect">每级时间流速与能量产量 ×10；最高 8 级，8 级后才能购买强核力。</p>
              </div>
              <div class="act">
                <span class="cost">
                  {{ store.game.compressionLevel >= STAGE0.curvatureMax ? '已满级' : `${fmt(curvatureCost)} Eₚ` }}
                </span>
                <span v-if="store.game.compressionLevel >= STAGE0.curvatureMax" class="badge ok">已满级</span>
                <button v-else :disabled="!canCurvature" @click="store.buyCurvature()">
                  升级到 {{ nextCurvatureLevel }} 级
                </button>
              </div>
            </article>

            <article class="upgrade" :class="{ done: strongForceOpen }">
              <div class="info">
                <h3>强核力</h3>
                <p class="muted small effect">进入 0C，开放弦模与基本粒子界面；第 1 阶段核子装配能量成本 −10%。</p>
                <p v-if="!strongForceOpen && store.game.compressionLevel < STAGE0.curvatureMax" class="muted small">
                  需要时空曲率 8 级
                </p>
              </div>
              <div class="act">
                <span class="cost">{{ fmt(STAGE0.strongForceCost) }} Eₚ</span>
                <span v-if="strongForceOpen" class="badge ok">已购买</span>
                <button v-else :disabled="!canStrongForce" @click="store.buyStrongForce()">购买</button>
              </div>
            </article>

            <article class="upgrade" :class="{ done: store.game.inflationLevel >= 1 }">
              <div class="info">
                <h3>空间暴胀</h3>
                <p class="muted small effect">v 再 ×10³；0C 内宇宙尺度按 S 形膨胀到 10²⁶ 倍。</p>
                <p v-if="phase === '0A' || phase === '0B'" class="muted small">进入 0C 后可购买</p>
              </div>
              <div class="act">
                <span class="cost">{{ fmt(STAGE0.inflationCost) }} Eₚ</span>
                <span v-if="store.game.inflationLevel >= 1" class="badge ok">已购买</span>
                <button v-else :disabled="!canInflation" @click="store.buyInflation()">购买</button>
              </div>
            </article>

            <article class="upgrade" :class="{ done: remainingModes === 0 }">
              <div class="info">
                <h3>凝聚弦模</h3>
                <p class="muted small effect">每个弦模用于解锁 1 种基本粒子；持有与已消耗合计上限 18。</p>
                <p v-if="strongForceOpen" class="muted small">
                  持有 {{ store.game.stringModes }} 个 · 剩余额度 {{ remainingModes }}
                </p>
                <p v-else class="muted small">购买强核力后开放</p>
              </div>
              <div class="act">
                <span class="cost">{{ fmt(STAGE0.stringModeCost) }} Eₚ</span>
                <span v-if="remainingModes === 0" class="badge ok">额度已满</span>
                <button v-else :disabled="!canCondense" @click="store.condenseStringMode()">凝聚 1 个</button>
              </div>
            </article>
          </div>
          <p v-if="phase === '0D'" class="muted small">粒子解锁请到「基本粒子」页操作。</p>
        </section>

        <section class="panel">
          <h2>状态</h2>
          <dl class="stats">
            <div><dt>时间流速</dt><dd>{{ fmt(timeScaleValue) }} tₚ/秒</dd></div>
            <div v-if="phase !== '0D' && phase !== 'complete'"><dt>能量产量</dt><dd>10 Eₚ/tₚ</dd></div>
            <div v-if="strongForceOpen"><dt>弦模</dt><dd>持有 {{ store.game.stringModes }} · 剩余 {{ remainingModes }}</dd></div>
            <div v-if="darkMatterUnlocked">
              <dt>暗物质加成</dt>
              <dd>+{{ ((darkBonus.toNumber() - 1) * 100).toFixed(decimals) }}%</dd>
            </div>
            <div v-if="phase === '0D' || phase === 'complete'">
              <dt>已解锁粒子</dt><dd>{{ unlockedN }} / 18</dd>
            </div>
            <div v-if="phase === '0D'"><dt>每种粒子产量</dt><dd>{{ fmt(particleRate) }} /秒</dd></div>
            <div v-if="phase === '0D'"><dt>总粒子数</dt><dd>{{ totalParticlesText }}</dd></div>
          </dl>
        </section>
      </div>
    </template>

    <template v-else-if="tab === 'particles'">
      <section v-if="!strongForceOpen" class="panel">
        <h2>基本粒子</h2>
        <p>购买强核力后开放基本粒子界面。</p>
        <p class="muted small">当前阶段：{{ phaseLabel }}。</p>
      </section>
      <template v-else>
        <section class="panel">
          <h2>再加热进度</h2>
          <p>
            已解锁 {{ unlockedN }} / 18 · 完成组 {{ completedGroups }} / 5 · 总粒子 {{ totalParticlesText }}
          </p>
          <div class="bar"><i :style="{ width: pct(unlockedN / 18) }"></i></div>
          <p v-if="phase === '0C'" class="muted small">进入 0D 后才能解锁粒子；现在可以先凝聚弦模。</p>
        </section>

        <section v-for="group in PARTICLE_GROUPS" :key="group.index" class="panel group-panel">
          <div class="group-head">
            <h2>{{ group.label }} · {{ group.name }}</h2>
            <span :class="groupBadgeClass(group)">{{ groupStatus(group) }}</span>
          </div>
          <p class="muted small">组价 {{ fmt(group.price) }} Eₚ / 个，解锁还需 1 个弦模。</p>
          <div class="particle-list">
            <article
              v-for="id in group.members"
              :key="id"
              class="particle-card"
              :class="{ locked: !isUnlocked(id) }"
            >
              <header>
                <strong>{{ defOf(id).name }}</strong>
                <span class="symbol">{{ defOf(id).symbol }}</span>
              </header>
              <p class="muted small">{{ defOf(id).effect }}</p>
              <template v-if="isUnlocked(id)">
                <p class="stock">库存 {{ fmt(store.game.particles[id]) }} <span class="muted">· +{{ fmt(particleRate) }}/秒</span></p>
              </template>
              <template v-else-if="phase === '0D' && group.index === currentGroup">
                <p class="stock">价格 {{ fmt(group.price) }} Eₚ + 1 弦模</p>
                <button :disabled="!canUnlock(id)" @click="store.unlockParticle(id)">解锁</button>
              </template>
              <p v-else class="muted small">需先完成上一组。</p>
            </article>
          </div>
        </section>
      </template>
    </template>

    <template v-else>
      <section v-for="force in theoryForces" :key="force.key" class="panel force-panel">
        <div class="group-head">
          <h2>{{ force.name }}</h2>
          <span :class="force.unlocked ? 'badge ok' : 'badge'">{{ force.unlocked ? '已点亮' : '未点亮' }}</span>
        </div>
        <p v-if="force.unlocked">{{ force.effect }}</p>
        <template v-else>
          <p class="muted small">{{ force.effect }}</p>
          <button
            v-if="force.key === 'gravity' && phase === '0A' && !store.game.gravityUnlocked"
            :disabled="!canGravity"
            @click="store.buyGravity()"
          >
            购买引力 · {{ fmt(STAGE0.gravityCost) }} Eₚ
          </button>
          <button
            v-else-if="force.key === 'strong' && strongForceAvailable(store.game)"
            :disabled="!canStrongForce"
            @click="store.buyStrongForce()"
          >
            购买强核力 · {{ fmt(STAGE0.strongForceCost) }} Eₚ
          </button>
          <p v-else class="muted small">当前阶段尚不可购买。</p>
        </template>
      </section>
    </template>

    <footer class="muted small">阶段 0 · 占位数值 · 自动保存间隔 10 秒</footer>

    <div v-if="settingsOpen" class="modal-backdrop" @click.self="settingsOpen = false">
      <section class="modal">
        <div class="modal-head">
          <h2>设置</h2>
          <button class="ghost" @click="settingsOpen = false">关闭</button>
        </div>

        <div class="field">
          <label class="check"><input type="checkbox" :checked="store.game.settings.autoSave" @change="onAutoSaveChange" /> 自动保存（每 10 秒）</label>
        </div>
        <div class="field">
          <span>小数位数</span>
          <select :value="decimals" @change="onDecimalsChange">
            <option value="2">2 位</option>
            <option value="3">3 位</option>
            <option value="4">4 位</option>
          </select>
        </div>
        <div class="field">
          <span>上次保存</span>
          <span class="muted">{{ store.lastSavedText }}</span>
        </div>
        <div class="row">
          <button @click="manualSave()">手动保存</button>
          <button @click="exportSave()">导出存档</button>
          <button @click="importInput?.click()">导入存档</button>
          <input ref="importInput" type="file" accept="application/json,.json" hidden @change="onImportFile" />
        </div>

        <h3 class="dev-head">开发者通道</h3>
        <div class="row">
          <button @click="store.fastForward(10)">快进 10 秒</button>
          <button @click="store.fastForward(60)">快进 60 秒</button>
          <button @click="store.simulateOffline(600)">模拟离线 10 分钟</button>
          <button @click="store.simulateOffline(86400)">模拟离线 1 天</button>
        </div>

        <div class="row danger-row">
          <button class="danger" @click="resetOpen = true">硬重置</button>
        </div>
      </section>
    </div>

    <div v-if="resetOpen" class="modal-backdrop">
      <section class="modal">
        <div class="modal-head">
          <h2>确认硬重置</h2>
        </div>
        <p>硬重置会清空全部进度、粒子与设置，并回到 0A 初始状态。此操作不可撤销。</p>
        <p class="muted small">建议先导出存档备份。</p>
        <div class="row">
          <button ref="resetCancel" @click="resetOpen = false">取消</button>
          <button class="danger" @click="confirmHardReset()">确认重置</button>
        </div>
      </section>
    </div>
  </main>
</template>
