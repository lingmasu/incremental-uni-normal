import { describe, expect, it } from 'vitest'
import { buildSnapshot } from '../src/game/snapshot'
import { D } from '../src/utils/bigNumber'
import { createTestEngine } from './fixtures'

describe('界面快照', () => {
  it('初始 0A 快照包含资源、理论、隐藏粒子组与默认设置', () => {
    const engine = createTestEngine()
    const snapshot = buildSnapshot(engine, { dev: false })

    expect(snapshot.stage.phase).toBe('0A')
    expect(snapshot.stage.label).toBe('0A')
    expect(snapshot.stage.index).toBe(1)
    expect(snapshot.stage.name).toBe('奇点／普朗克时期')

    const energy = snapshot.resources.find((resource) => resource.id === 'energy')
    expect(energy?.amount).toBe('0')
    expect(energy?.perSecond).toBe('+1 / 秒')

    const strings = snapshot.resources.find((resource) => resource.id === 'stringModes')
    expect(strings?.amount).toBe('0')
    expect(strings?.perSecond).toBe('未开放')

    const gravity = snapshot.theory.find((force) => force.id === 'gravity')
    expect(gravity?.unlocked).toBe(false)
    expect(gravity?.buy?.cost).toBe('5')
    expect(gravity?.buy?.canBuy).toBe(false)
    expect(gravity?.buy?.reason).toContain('还需')

    const strongForce = snapshot.theory.find((force) => force.id === 'strongForce')
    expect(strongForce?.unlocked).toBe(false)
    expect(strongForce?.buy).toBeNull()
    expect(snapshot.theory.find((force) => force.id === 'weakForce')?.unlocked).toBe(false)

    expect(snapshot.upgrades).toHaveLength(0)
    expect(snapshot.particleGroups.every((group) => group.hidden)).toBe(true)
    expect(snapshot.universe.particlesOpen).toBe(false)
    expect(snapshot.universe.canStartExpansion).toBe(false)
    expect(snapshot.universe.timeDisplay).toContain('秒')
    expect(snapshot.universe.timeFlowDisplay).toBe('0.1 tₚ/秒')
    expect(snapshot.settings).toEqual({ autoSave: true, decimals: 2 })
    expect(snapshot.dev).toBe(false)
  })

  it('购买引力后立即显示时空曲率升级，但 0A 阶段不可购买', () => {
    const engine = createTestEngine()
    engine.injectResource('energy', 10)
    engine.buyUpgrade('gravity')

    const snapshot = buildSnapshot(engine, { dev: false })
    const curvature = snapshot.upgrades.find((upgrade) => upgrade.id === 'curvature')
    expect(curvature?.unlocked).toBe(false)
    expect(curvature?.canBuy).toBe(false)
    expect(curvature?.reason).toBe('进入 0B 后可购买')
    expect(snapshot.stage.phase).toBe('0A')
  })

  it('购买引力并进入 0B 后显示时空曲率升级', () => {
    const engine = createTestEngine()
    engine.injectResource('energy', 55)
    engine.buyUpgrade('gravity')
    engine.startExpansion()
    engine.injectResource('energy', 50)
    engine.buyUpgrade('curvature')

    const snapshot = buildSnapshot(engine, { dev: false })
    expect(snapshot.universe.gravityUnlocked).toBe(true)
    expect(snapshot.theory.find((force) => force.id === 'gravity')?.unlocked).toBe(true)
    const curvature = snapshot.upgrades.find((upgrade) => upgrade.id === 'curvature')
    expect(curvature?.level).toBe(1)
    expect(curvature?.maxLevel).toBe(8)
    expect(curvature?.cost).toBe('300')
    expect(snapshot.stage.phase).toBe('0B')
  })

  it('强核力后显示暗物质组，但 0C 阶段不可解锁', () => {
    const engine = createTestEngine()
    engine.setPhase('0C')
    const snapshot = buildSnapshot(engine, { dev: false })

    expect(snapshot.universe.strongForceUnlocked).toBe(true)
    expect(snapshot.universe.particlesOpen).toBe(true)
    expect(snapshot.particleGroups.every((group) => !group.hidden)).toBe(true)

    const g1 = snapshot.particleGroups.find((group) => group.id === 'G1')
    expect(g1?.state).toBe('locked')
    expect(g1?.particles[0]?.reason).toBe('再加热后开放')
    expect(snapshot.universe.stringModesRemaining).toBe(18)
  })

  it('0D 解锁暗物质后显示库存、自动产生速率与下一组', () => {
    const engine = createTestEngine()
    engine.setPhase('0D')
    engine.injectResource('energy', '1e11')
    engine.injectResource('stringModes', 1)
    engine.unlockParticle('darkMatter')
    engine.state.particles.darkMatter = D(1000)

    const snapshot = buildSnapshot(engine, { dev: false })
    const g1 = snapshot.particleGroups.find((group) => group.id === 'G1')
    expect(g1?.state).toBe('completed')
    expect(g1?.particles[0]?.unlocked).toBe(true)
    expect(g1?.particles[0]?.amount).toBe('1,000')
    expect(g1?.particles[0]?.autoRate).toBe('+51 / 秒')

    const g2 = snapshot.particleGroups.find((group) => group.id === 'G2')
    expect(g2?.state).toBe('current')
    expect(g2?.particles[0]?.cost).toBe('2e11')
    expect(snapshot.universe.unlockedCount).toBe(1)
    expect(snapshot.universe.currentGroupName).toContain('G2')
    expect(snapshot.universe.darkMatterCount).toBe('1,000')
    expect(snapshot.universe.stringModeCost).toBe('1.15e11')
    expect(snapshot.upgrades.map((upgrade) => upgrade.id)).toEqual(['curvature', 'inflation'])
    expect(snapshot.upgrades.every((upgrade) => upgrade.maxed)).toBe(true)
  })

  it('小数位数设置作用于所有数值显示', () => {
    const engine = createTestEngine()
    engine.state.settings.decimals = 4
    engine.state.energy = D('1.23456')

    const snapshot = buildSnapshot(engine, { dev: false })
    expect(snapshot.resources[0]?.amount).toBe('1.2346')
    expect(snapshot.settings.decimals).toBe(4)
  })

  it('完成状态显示结算信息', () => {
    const engine = createTestEngine()
    engine.setPhase('complete')

    const snapshot = buildSnapshot(engine, { dev: false })
    expect(snapshot.stage.phase).toBe('complete')
    expect(snapshot.stage.isFinal).toBe(true)
    expect(snapshot.stage.progress).toBe(1)
    expect(snapshot.completion.completed).toBe(true)
    expect(snapshot.completion.totalParticles).not.toBe('0')
    expect(snapshot.universe.unlockedCount).toBe(18)
  })
})
