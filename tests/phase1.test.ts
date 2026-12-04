import { describe, expect, it } from 'vitest'
import { GAME_CONFIG, type Phase } from '../src/config'
import { D } from '../src/utils/bigNumber'
import { settleOffline } from '../src/game/offline'
import { checkPhase1Transition } from '../src/game/phase1'
import { deserializeSave, serializeGameState } from '../src/game/save'
import { buildSnapshot } from '../src/game/snapshot'
import { createTestEngine } from './fixtures'

function enterPhase1(engine = createTestEngine()) {
  engine.state.phase = 'complete'
  for (const particle of GAME_CONFIG.particles) {
    engine.state.unlockedParticles[particle.id] = true
  }
  expect(engine.enterPhase1()).toBe(true)
  return engine
}

describe('第1阶段进入与1A机制', () => {
  it('从第0阶段完成进入 1A，保留库存并用 u/d/e 初始化 N', () => {
    const engine = createTestEngine()
    engine.state.phase = 'complete'
    engine.state.particles.up = D(10)
    engine.state.particles.down = D(20)
    engine.state.particles.electron = D(5)
    engine.state.particles.photon = D(999)
    engine.state.particles.gluon = D(7)
    for (const particle of GAME_CONFIG.particles) {
      engine.state.unlockedParticles[particle.id] = true
    }
    engine.state.energy = D(1234)

    expect(engine.enterPhase1()).toBe(true)
    expect(engine.state.phase).toBe('1A')
    expect(engine.state.energy.eq(1234)).toBe(true)
    expect(engine.state.phase1.entered).toBe(true)
    expect(engine.state.phase1.n.eq(35)).toBe(true)
    expect(engine.state.phase1.exciters).toEqual({
      up: 1,
      down: 1,
      electron: 1,
      photon: 1,
    })
    expect(engine.state.particles.photon.eq(999)).toBe(true)
    expect(engine.state.particles.gluon.eq(7)).toBe(true)
    expect(engine.state.unlockedParticles.up).toBe(true)
  })

  it('进入第1阶段后强核力保持已点亮', () => {
    const engine = enterPhase1()
    expect(engine.getUpgradeLevel('strongForce')).toBe(1)
    const snapshot = buildSnapshot(engine, { dev: false })
    expect(snapshot.universe.strongForceUnlocked).toBe(true)
    expect(
      snapshot.theory.find((force) => force.id === 'strongForce')?.unlocked,
    ).toBe(true)
  })

  it('进入 1B 后引力保持已点亮，理论页不回退为未解锁', () => {
    const engine = enterPhase1()
    engine.state.gravityUnlocked = true
    const p = engine.state.phase1
    p.n = D(GAME_CONFIG.phase1.goal1AN)
    p.logTime = D(GAME_CONFIG.phase1.timeThreshold['1B'])
    engine.state.particles.up = D(100)
    engine.state.particles.down = D(100)
    engine.state.particles.electron = D(100)
    engine.state.particles.photon = D(100)

    engine.simulate(0.1, 1)
    expect(engine.state.phase).toBe('1B')
    expect(engine.state.gravityUnlocked).toBe(true)
    expect(engine.isUpgradeUnlocked('gravity')).toBe(true)
    const snapshot = buildSnapshot(engine, { dev: false })
    expect(snapshot.universe.gravityUnlocked).toBe(true)
    expect(snapshot.theory.find((force) => force.id === 'gravity')?.unlocked).toBe(true)
  })

  it('开发者跳到 1B 时补齐引力与第0阶段前置', () => {
    const engine = createTestEngine()
    expect(engine.setPhase('1B')).toBe(true)
    expect(engine.state.gravityUnlocked).toBe(true)
    expect(engine.isUpgradeUnlocked('gravity')).toBe(true)
    const snapshot = buildSnapshot(engine, { dev: false })
    expect(snapshot.theory.find((force) => force.id === 'gravity')?.unlocked).toBe(true)
  })

  it('载入第1阶段旧存档时补齐引力解锁标记', () => {
    const source = enterPhase1()
    source.state.phase = '1B'
    source.state.gravityUnlocked = false

    const engine = createTestEngine()
    engine.loadState(source.state)
    expect(engine.state.gravityUnlocked).toBe(true)
  })

  it('旧存档停留在 complete 时下一帧自动进入 1A', () => {
    const engine = createTestEngine()
    engine.state.phase = 'complete'
    engine.state.energy = D('1e20')
    for (const particle of GAME_CONFIG.particles) {
      engine.state.unlockedParticles[particle.id] = true
    }
    engine.simulate(0.1)
    expect(engine.state.phase).toBe('1A')
    expect(engine.state.phase1.entered).toBe(true)
    expect(engine.state.energy.gt('1e20')).toBe(true)
  })

  it('载入停在 complete 的状态时立即进入 1A', () => {
    const engine = createTestEngine()
    engine.state.phase = 'complete'
    engine.state.energy = D('1e20')
    engine.loadState(engine.state)
    expect(engine.state.phase).toBe('1A')
    expect(engine.state.phase1.entered).toBe(true)
    expect(engine.state.energy.eq('1e20')).toBe(true)
  })

  it('1A 退出同时要求时间、N 与热平衡', () => {
    const engine = enterPhase1()
    engine.state.phase1.n = D(GAME_CONFIG.phase1.goal1AN)
    engine.state.phase1.logTime = D(-12)
    engine.state.energy = D(0)
    engine.state.particles.up = D(100)
    engine.state.particles.down = D(100)
    engine.state.particles.electron = D(100)

    // 热平衡未达标：光子库存是最小值的 2.5 倍
    engine.state.particles.photon = D(250)
    engine.simulate(0.1, 1)
    expect(engine.state.phase).toBe('1A')

    // 库存拉近后自动进入 1B
    engine.state.particles.photon = D(110)
    engine.simulate(0.1, 1)
    expect(engine.state.phase).toBe('1B')
  })

  it('热平衡只读取 u/d/e/γ 库存，与等级和其他粒子无关', () => {
    const engine = enterPhase1()
    const p = engine.state.particles
    p.up = D(100)
    p.down = D(100)
    p.electron = D(100)
    p.photon = D(100)
    expect(engine.getPhase1HeatBalanceRatio()).toBeCloseTo(1, 10)
    expect(engine.getPhase1HeatBalanceMultiplier()).toBe(1.25)

    // 重粒子库存不参与热平衡。
    p.charm = D('1e30')
    p.gluon = D('1e30')
    p.higgs = D('1e30')
    expect(engine.getPhase1HeatBalanceRatio()).toBeCloseTo(1, 10)
    expect(engine.getPhase1HeatBalanceMultiplier()).toBe(1.25)

    p.photon = D(150)
    expect(engine.getPhase1HeatBalanceRatio()).toBeCloseTo(1.5, 10)
    expect(engine.getPhase1HeatBalanceMultiplier()).toBe(1.15)

    p.photon = D(300)
    expect(engine.getPhase1HeatBalanceRatio()).toBeCloseTo(3, 10)
    expect(engine.getPhase1HeatBalanceMultiplier()).toBe(1)

    // 只改变激发线等级，库存比与热平衡不变。
    engine.state.phase1.exciters.up = 8
    expect(engine.getPhase1HeatBalanceRatio()).toBeCloseTo(3, 10)
    expect(engine.getPhase1HeatBalanceMultiplier()).toBe(1)

    // 任一激发线库存为 0 时视为完全失衡。
    p.up = D(0)
    expect(engine.getPhase1HeatBalanceRatio()).toBe(Infinity)
    expect(engine.getPhase1HeatBalanceMultiplier()).toBe(1)
  })

  it('第1阶段快照暴露激发线、装配与自动化数据', () => {
    const engine = enterPhase1()
    const snapshot = buildSnapshot(engine, { dev: false })
    expect(snapshot.phase1.active).toBe(true)
    expect(snapshot.phase1.canEnter).toBe(false)
    expect(snapshot.phase1.exciters).toHaveLength(4)
    expect(snapshot.phase1.exciters.every((item) => item.level === 1)).toBe(true)
    expect(snapshot.phase1.support.length).toBe(10)
    expect(snapshot.phase1.resonances).toHaveLength(11)
    expect(snapshot.phase1.resonances[0].refineEffect).toBe(
      '每次精炼：全局能量与粒子产量 +1%',
    )
    expect(snapshot.phase1.tuning.modes).toHaveLength(17)
    expect(snapshot.phase1.automation).toHaveLength(16)
    expect(snapshot.stage.phase).toBe('1A')
  })

  it('1A 起胶子随重粒子持续产生', () => {
    const engine = enterPhase1()
    engine.state.particles.gluon = D(0)
    expect(engine.getPhase1ParticleRate('gluon').gt(0)).toBe(true)
    engine.simulate(10, 1)
    expect(engine.state.particles.gluon.gt(0)).toBe(true)
  })

  it('1A 激发线产量明显高于重粒子自动产生', () => {
    const engine = enterPhase1()
    const upRate = engine.getPhase1ParticleRate('up')
    const heavyRate = engine.getPhase1ParticleRate('charm')
    expect(upRate.gt(heavyRate.mul(10))).toBe(true)
  })
})

describe('第1阶段共振与调律', () => {
  it('共振激活扣能量、发放爆发并提升 R/Q', () => {
    const engine = enterPhase1()
    engine.state.phase = '1B'
    engine.state.energy = D('1e19')
    const upBefore = engine.state.particles.up

    expect(engine.activateResonance('charm')).toBe(true)
    expect(engine.state.phase1.resonances.charm).toBe(1)
    expect(engine.getPhase1ResonanceCount()).toBe(1)
    expect(engine.getPhase1RefinementCount()).toBe(0)
    // c 激活发放 60 秒 u/d 产量
    expect(engine.state.particles.up.gt(upBefore)).toBe(true)

    const cost = engine.getResonanceRefineCost('charm')
    expect(cost.eq(D(GAME_CONFIG.phase1.resonanceBaseCost.charm).mul(3))).toBe(true)
    expect(engine.refineResonance('charm')).toBe(true)
    expect(engine.state.phase1.resonances.charm).toBe(2)
    expect(engine.getPhase1RefinementCount()).toBe(1)
  })

  it('调律点按来源汇总、分配有上限且重置返还全部点', () => {
    const engine = createTestEngine()
    engine.setPhase('1C')
    engine.state.phase1.tuning = Object.fromEntries(
      Object.keys(engine.state.phase1.tuning).map((id) => [id, 0]),
    ) as typeof engine.state.phase1.tuning
    // 11 个共振激活 + 胶子场 8 级 + 1C 装配 1000 个 → 11 + 8 + 10
    for (const id of Object.keys(engine.state.phase1.resonances) as Array<
      keyof typeof engine.state.phase1.resonances
    >) {
      engine.state.phase1.resonances[id] = 1
    }
    engine.state.phase1.gluonFieldLevel = 8
    engine.state.phase1.nucleonsAssembled1C = D(1000)
    expect(engine.getTuningTotalPoints()).toBe(29)
    expect(engine.isTuningUnlocked()).toBe(true)

    for (let i = 0; i < GAME_CONFIG.phase1.tuningMaxPerMode; i += 1) {
      expect(engine.allocateTuning('up')).toBe(true)
    }
    expect(engine.allocateTuning('up')).toBe(false)
    expect(engine.getTuningAllocated()).toBe(5)
    expect(engine.getTuningAvailable()).toBe(24)

    expect(engine.canResetTuning()).toBe(true)
    expect(engine.resetTuning()).toBe(true)
    expect(engine.getTuningAllocated()).toBe(0)
  })
})

describe('第1阶段电弱相变', () => {
  it('1A 不可购买；1B 购买后同时点亮弱核力与电磁力并解锁电磁耦合', () => {
    const engine = enterPhase1()
    expect(engine.state.phase).toBe('1A')
    expect(engine.canBuyElectroweakTransition()).toBe(false)
    expect(engine.isWeakForceUnlocked()).toBe(false)

    engine.state.phase = '1B'
    engine.state.energy = D(GAME_CONFIG.phase1.electroweakCost).div(2)
    expect(engine.canBuyElectroweakTransition()).toBe(false)
    expect(engine.buyElectroweakTransition()).toBe(false)

    engine.state.energy = D(GAME_CONFIG.phase1.electroweakCost)
    expect(engine.canBuyElectroweakTransition()).toBe(true)
    expect(engine.isPhase1SupportUnlocked('electromagnetic')).toBe(false)

    expect(engine.buyUpgrade('electroweak')).toBe(true)
    expect(engine.state.energy.lt(1)).toBe(true)
    expect(engine.state.phase1.electroweakUnlocked).toBe(true)
    expect(engine.isWeakForceUnlocked()).toBe(true)
    expect(engine.isPhase1SupportUnlocked('electromagnetic')).toBe(true)
    // 一次性升级：不能重复购买
    expect(engine.canBuyElectroweakTransition()).toBe(false)

    const snapshot = buildSnapshot(engine, { dev: false })
    expect(snapshot.theory.find((force) => force.id === 'weakForce')?.unlocked).toBe(true)
    expect(snapshot.theory.find((force) => force.id === 'electromagnetic')?.unlocked).toBe(true)
  })

  it('电弱相变存档往返保留，旧存档默认未购买', () => {
    const engine = enterPhase1()
    engine.state.phase = '1B'
    engine.state.phase1.electroweakUnlocked = true
    const raw = JSON.parse(JSON.stringify(serializeGameState(engine.state, 1000)))
    const restored = deserializeSave(raw, GAME_CONFIG)
    expect(restored.ok).toBe(true)
    if (!restored.ok) return
    expect(restored.state.phase1.electroweakUnlocked).toBe(true)

    const legacy = raw as Record<string, unknown>
    const phase1 = { ...(legacy.phase1 as Record<string, unknown>) }
    delete phase1.electroweakUnlocked
    legacy.phase1 = phase1
    const parsedLegacy = deserializeSave(legacy, GAME_CONFIG)
    expect(parsedLegacy.ok).toBe(true)
    if (!parsedLegacy.ok) return
    expect(parsedLegacy.state.phase1.electroweakUnlocked).toBe(false)
  })
})

describe('第1阶段强子装配', () => {
  it('装配质子消耗 2u+1d+1g 与能量并累计 1C 核子', () => {
    const engine = createTestEngine()
    engine.setPhase('1C')
    engine.state.energy = D('1e18')
    engine.state.particles.up = D(10)
    engine.state.particles.down = D(10)
    engine.state.particles.gluon = D(10)

    expect(engine.assembleNucleon('proton')).toBe(true)
    expect(engine.state.phase1.protons.eq(1)).toBe(true)
    expect(engine.state.particles.up.eq(8)).toBe(true)
    expect(engine.state.particles.down.eq(9)).toBe(true)
    expect(engine.state.particles.gluon.eq(9)).toBe(true)
    expect(engine.state.phase1.nucleonsAssembled1C.eq(1)).toBe(true)

    expect(engine.assembleNucleon('neutron')).toBe(true)
    expect(engine.state.phase1.neutrons.eq(1)).toBe(true)
    expect(engine.state.particles.up.eq(7)).toBe(true)
    expect(engine.state.particles.down.eq(7)).toBe(true)
  })

  it('1C 满足时间、核子、禁闭度与调律点后进入 1D', () => {
    const engine = createTestEngine()
    engine.setPhase('1C')
    engine.state.phase1.logTime = D(GAME_CONFIG.phase1.timeThreshold['1D'])
    engine.state.phase1.gluonFieldLevel = 8
    engine.state.phase1.protons = D(600)
    engine.state.phase1.neutrons = D(400)
    engine.state.phase1.tuning.up = 5
    engine.state.phase1.tuning.down = 5

    engine.simulate(0.1, 1)
    expect(engine.state.phase).toBe('1D')
  })

  it('1D 满足第五章全部条件后进入 complete1', () => {
    const engine = createTestEngine()
    engine.setPhase('1D')
    engine.state.phase1.protons = D(1500)
    engine.state.phase1.neutrons = D(1500)
    engine.state.phase1.stabilizerLevel = 8
    engine.state.phase1.tuning = {
      ...engine.state.phase1.tuning,
      up: 5,
      down: 5,
      electron: 5,
      photon: 5,
      gluon: 5,
      Z: 5,
    }
    expect(engine.getTuningAllocated()).toBe(30)
    expect(engine.getEffectiveStability()).toBeGreaterThanOrEqual(0.8)

    engine.simulate(0.1, 1)
    expect(engine.state.phase).toBe('complete1')
    expect(engine.state.stats.phase1CompletedAtSeconds).not.toBeNull()
  })
})

describe('第1阶段自动化与比例控制器', () => {
  it('1A/1B 不能装配核子，进入 1C 后才开放', () => {
    const engine = enterPhase1()
    engine.state.energy = D('1e30')
    engine.state.particles.up = D(100)
    engine.state.particles.down = D(100)
    engine.state.particles.gluon = D(100)
    expect(engine.canAssembleNucleon('proton')).toBe(false)
    expect(engine.assembleNucleon('proton')).toBe(false)

    engine.state.phase = '1C'
    expect(engine.canAssembleNucleon('proton')).toBe(true)
    expect(engine.assembleNucleon('proton')).toBe(true)
  })

  it('1C 总核子达到 500 后解锁 1C 自动化，但当前暂停执行', () => {
    const engine = createTestEngine()
    engine.setPhase('1C')
    engine.state.phase1.protons = D(250)
    engine.state.phase1.neutrons = D(250)
    expect(GAME_CONFIG.phase1.automationEnabled).toBe(false)
    expect(engine.isPhase1AutomationUnlocked('gluonField')).toBe(true)
    expect(engine.isPhase1AutomationUnlocked('fluxTube')).toBe(true)
    expect(engine.isPhase1AutomationUnlocked('assembly')).toBe(true)
    expect(engine.isPhase1AutomationUnlocked('bindingRecovery')).toBe(true)

    const levelBefore = engine.state.phase1.gluonFieldLevel
    engine.setPhase1Automation('gluonField', true)
    engine.simulate(8.1, 0.1)
    expect(engine.state.phase1.gluonFieldLevel).toBe(levelBefore)
  })

  it('旧存档开启装配线时，自动化关闭则不自动生产核子', () => {
    const engine = createTestEngine()
    engine.setPhase('1C')
    engine.state.energy = D('1e30')
    engine.state.particles.up = D(1000)
    engine.state.particles.down = D(1000)
    engine.state.particles.gluon = D(1000)
    engine.state.phase1.protons = D(10)
    engine.state.phase1.neutrons = D(10)
    engine.state.phase1.automation.assembleProton = true

    engine.simulate(20, 0.5)
    expect(engine.state.phase1.protons.eq(10)).toBe(true)
    expect(engine.state.phase1.neutrons.eq(10)).toBe(true)
  })

  it('1D 比例控制器在检查间隔内转换到 5% 容差', () => {
    const engine = createTestEngine()
    engine.setPhase('1D')
    engine.state.energy = D('1e30')
    engine.state.phase1.ratioControllerUnlocked = true
    engine.state.phase1.ratioControllerEnabled = true
    engine.state.phase1.protons = D(2000)
    engine.state.phase1.neutrons = D(0)

    engine.simulate(2.1, 0.1)
    const total = engine.getTotalNucleons()
    const diff = engine.state.phase1.protons
      .sub(engine.state.phase1.neutrons)
      .abs()
      .div(total)
      .toNumber()
    expect(total.eq(2000)).toBe(true)
    expect(diff).toBeLessThanOrEqual(0.05)
  })
})

describe('第1阶段1A真空冷却与弱电预热', () => {
  it('真空冷却每次推进 0.25 个数量级并进入 10 秒冷却', () => {
    const engine = enterPhase1()
    engine.state.energy = D('1e30')
    const p = engine.state.phase1
    const logBefore = p.logTime
    const cost = engine.getVacuumCoolingCost()

    expect(engine.canVacuumCool()).toBe(true)
    expect(engine.vacuumCool()).toBe(true)
    expect(p.vacuumCoolingUsed).toBeCloseTo(0.25, 10)
    expect(p.logTime.sub(logBefore).eq(0.25)).toBe(true)
    expect(p.vacuumCoolingCooldown).toBe(GAME_CONFIG.phase1.vacuumCoolingCooldown)
    expect(engine.state.energy.eq(D('1e30').sub(cost))).toBe(true)
    expect(engine.canVacuumCool()).toBe(false)

    engine.simulate(GAME_CONFIG.phase1.vacuumCoolingCooldown + 0.1, 0.5)
    expect(p.vacuumCoolingCooldown).toBe(0)
    expect(engine.canVacuumCool()).toBe(true)
  })

  it('真空冷却在 1A 最多推进 5 个数量级，用尽后不可再用', () => {
    const engine = enterPhase1()
    engine.state.energy = D('1e40')
    const p = engine.state.phase1

    for (let i = 0; i < 20; i += 1) {
      p.vacuumCoolingCooldown = 0
      expect(engine.vacuumCool()).toBe(true)
    }
    expect(p.vacuumCoolingUsed).toBe(GAME_CONFIG.phase1.vacuumCoolingMaxOrders)
    p.vacuumCoolingCooldown = 0
    expect(engine.canVacuumCool()).toBe(false)
    expect(engine.vacuumCool()).toBe(false)
  })

  it('弱电预热在 N≥100,000 解锁，0% 可重选目标、注入后锁定', () => {
    const engine = enterPhase1()
    engine.state.energy = D('1e30')
    const p = engine.state.phase1

    p.n = D('99999')
    expect(engine.canSelectPreheatTarget('charm')).toBe(false)
    p.n = D(GAME_CONFIG.phase1.preheatUnlockN)
    expect(engine.canSelectPreheatTarget('charm')).toBe(true)

    expect(engine.selectPreheatTarget('charm')).toBe(true)
    expect(p.preheatTarget).toBe('charm')
    // 进度为 0 时允许重选。
    expect(engine.selectPreheatTarget('strange')).toBe(true)
    expect(p.preheatTarget).toBe('strange')
    expect(engine.selectPreheatTarget('charm')).toBe(true)

    expect(engine.injectPreheat()).toBe(true)
    expect(p.preheatProgress).toBeCloseTo(0.1, 10)
    expect(engine.canSelectPreheatTarget('strange')).toBe(false)
  })

  it('弱电预热总成本为激活费 30%，单次成本按几何增长', () => {
    const engine = enterPhase1()
    const p = engine.state.phase1
    p.n = D(GAME_CONFIG.phase1.preheatUnlockN)
    p.preheatTarget = 'charm'

    const total = engine.getPreheatTotalCost('charm')
    expect(
      total.eq(D(GAME_CONFIG.phase1.resonanceBaseCost.charm).mul(0.3)),
    ).toBe(true)

    const steps = GAME_CONFIG.phase1.preheatSteps
    let summed = D(0)
    let previous = D(0)
    for (let i = 0; i < steps; i += 1) {
      const step = engine.getPreheatStepCost('charm', i)
      if (i > 0) expect(step.gt(previous)).toBe(true)
      previous = step
      summed = summed.add(step)
    }
    expect(summed.div(total).toNumber()).toBeCloseTo(1, 10)

    engine.state.energy = total.mul(3)
    const energyBefore = engine.state.energy
    for (let i = 0; i < steps; i += 1) {
      p.preheatCooldown = 0
      expect(engine.injectPreheat()).toBe(true)
    }
    expect(p.preheatProgress).toBe(1)
    expect(
      energyBefore.sub(engine.state.energy).div(total).toNumber(),
    ).toBeCloseTo(1, 10)
    expect(engine.canInjectPreheat()).toBe(false)
  })

  it('预热满 100% 进入 1B：目标共振免费激活且不发放爆发', () => {
    const engine = enterPhase1()
    engine.state.energy = D('1e30')
    const p = engine.state.phase1
    p.n = D(GAME_CONFIG.phase1.preheatUnlockN)
    p.preheatTarget = 'charm'
    p.preheatProgress = 1

    // 满足 1A 退出条件。
    p.n = D(GAME_CONFIG.phase1.goal1AN)
    p.logTime = D(GAME_CONFIG.phase1.timeThreshold['1B'])
    const energyBefore = engine.state.energy
    const upBefore = engine.state.particles.up
    const downBefore = engine.state.particles.down

    expect(checkPhase1Transition(engine.state, GAME_CONFIG)).toBe('1B')
    expect(p.resonances.charm).toBe(1)
    expect(engine.state.energy.eq(energyBefore)).toBe(true)
    expect(engine.state.particles.up.eq(upBefore)).toBe(true)
    expect(engine.state.particles.down.eq(downBefore)).toBe(true)
  })

  it('预热未满 100% 进入 1B：全额返还已投入能量且不预激活', () => {
    const engine = enterPhase1()
    const p = engine.state.phase1
    p.n = D(GAME_CONFIG.phase1.preheatUnlockN)
    p.preheatTarget = 'charm'

    const total = engine.getPreheatTotalCost('charm')
    engine.state.energy = total.mul(3)
    const energyBefore = engine.state.energy
    for (let i = 0; i < 3; i += 1) {
      p.preheatCooldown = 0
      expect(engine.injectPreheat()).toBe(true)
    }
    expect(p.preheatProgress).toBeCloseTo(0.3, 10)

    p.n = D(GAME_CONFIG.phase1.goal1AN)
    p.logTime = D(GAME_CONFIG.phase1.timeThreshold['1B'])
    expect(checkPhase1Transition(engine.state, GAME_CONFIG)).toBe('1B')
    expect(p.resonances.charm).toBe(0)
    expect(p.preheatTarget).toBeNull()
    expect(p.preheatProgress).toBe(0)
    // 未满 100%：按实际已投入的几何增长成本全额返还，回到投入前。
    expect(engine.state.energy.div(energyBefore).toNumber()).toBeCloseTo(1, 9)
  })

  it('冷却与预热字段可存档往返，旧存档缺省为 0/null', () => {
    const engine = enterPhase1()
    engine.state.phase1.vacuumCoolingUsed = 1.25
    engine.state.phase1.vacuumCoolingCooldown = 4
    engine.state.phase1.preheatTarget = 'top'
    engine.state.phase1.preheatProgress = 0.4
    engine.state.phase1.preheatCooldown = 1.5

    const raw = serializeGameState(engine.state, 1000)
    const loaded = deserializeSave(JSON.parse(JSON.stringify(raw)), GAME_CONFIG)
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    expect(loaded.state.phase1.vacuumCoolingUsed).toBe(1.25)
    expect(loaded.state.phase1.vacuumCoolingCooldown).toBe(4)
    expect(loaded.state.phase1.preheatTarget).toBe('top')
    expect(loaded.state.phase1.preheatProgress).toBe(0.4)
    expect(loaded.state.phase1.preheatCooldown).toBe(1.5)

    const legacy = JSON.parse(JSON.stringify(raw))
    delete legacy.phase1.vacuumCoolingUsed
    delete legacy.phase1.vacuumCoolingCooldown
    delete legacy.phase1.preheatTarget
    delete legacy.phase1.preheatProgress
    delete legacy.phase1.preheatCooldown
    const legacyLoaded = deserializeSave(legacy, GAME_CONFIG)
    expect(legacyLoaded.ok).toBe(true)
    if (!legacyLoaded.ok) return
    expect(legacyLoaded.state.phase1.vacuumCoolingUsed).toBe(0)
    expect(legacyLoaded.state.phase1.vacuumCoolingCooldown).toBe(0)
    expect(legacyLoaded.state.phase1.preheatTarget).toBeNull()
    expect(legacyLoaded.state.phase1.preheatProgress).toBe(0)
    expect(legacyLoaded.state.phase1.preheatCooldown).toBe(0)
  })
})

describe('第1阶段存档与离线', () => {
  it('存档 v5 往返保留第1阶段状态', () => {
    const engine = enterPhase1()
    engine.state.phase = '1C'
    engine.state.phase1.n = D('123456')
    engine.state.phase1.logTime = D(-6.5)
    engine.state.phase1.exciters.up = 7
    engine.state.phase1.resonances.charm = 3
    engine.state.phase1.gluonFieldLevel = 4
    engine.state.phase1.protons = D(42)
    engine.state.phase1.neutrons = D(24)
    engine.state.phase1.tuning.up = 2

    const raw = serializeGameState(engine.state, 1000)
    expect(raw.version).toBe(5)
    const loaded = deserializeSave(JSON.parse(JSON.stringify(raw)), GAME_CONFIG)
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    expect(loaded.state.phase).toBe('1C')
    expect(loaded.state.phase1.n.eq('123456')).toBe(true)
    expect(loaded.state.phase1.logTime.eq(-6.5)).toBe(true)
    expect(loaded.state.phase1.exciters.up).toBe(7)
    expect(loaded.state.phase1.resonances.charm).toBe(3)
    expect(loaded.state.phase1.gluonFieldLevel).toBe(4)
    expect(loaded.state.phase1.protons.eq(42)).toBe(true)
    expect(loaded.state.phase1.tuning.up).toBe(2)
  })

  it('离线结算第1阶段产量且不自动购买升级', () => {
    const engine = enterPhase1()
    engine.state.phase1.automation.exciterUp = true
    engine.state.phase1.logTime = D(-30)
    const levelBefore = engine.state.phase1.exciters.up
    const energyBefore = engine.state.energy
    const nBefore = engine.state.phase1.n

    const summary = settleOffline(engine.state, GAME_CONFIG, 1000, 1000 + 3600_000)
    expect(summary.applied).toBe(true)
    expect(summary.energyGained.gt(0)).toBe(true)
    expect(summary.totalParticlesGained.gt(0)).toBe(true)
    expect(engine.state.energy.gt(energyBefore)).toBe(true)
    expect(engine.state.phase1.n.gt(nBefore)).toBe(true)
    expect(engine.state.phase1.exciters.up).toBe(levelBefore)
  })

  it('第1阶段自动化按 N 与阶段解锁', () => {
    const engine = enterPhase1()
    expect(engine.isPhase1AutomationUnlocked('exciterUp')).toBe(false)
    expect(engine.isPhase1AutomationUnlocked('heatBath')).toBe(false)
    engine.state.phase1.n = D('20000')
    expect(engine.isPhase1AutomationUnlocked('exciterUp')).toBe(true)
    expect(engine.isPhase1AutomationUnlocked('heatBath')).toBe(false)
    engine.state.phase1.n = D('100000')
    expect(engine.isPhase1AutomationUnlocked('heatBath')).toBe(true)

    const phase: Phase = '1B'
    engine.state.phase = phase
    engine.state.phase1.n = D('300000')
    expect(engine.isPhase1AutomationUnlocked('resonanceRefine')).toBe(true)
    expect(engine.isPhase1AutomationUnlocked('higgs')).toBe(true)
  })
})
