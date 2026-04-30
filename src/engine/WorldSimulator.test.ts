// WorldSimulator tests: Unit tests (Task 6.8) + Property tests (Tasks 6.9–6.13)
// Feature: ai-wuxia-world

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import * as fc from 'fast-check'
import {
  WorldSimulator,
  SPEED_INTERVALS,
  clampRelationship,
  clampMartialLevel,
  applyPrestigeChange,
  applyTraitChange,
  dissolveFactionMembers,
} from './WorldSimulator'
import type { GameEvent, WorldState, NPC, Faction } from '../types'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeNPC(overrides: Partial<NPC> = {}): NPC {
  return {
    id: 'npc-1',
    name: '测试侠客',
    factionId: 'faction-1',
    martialLevel: 5,
    traits: ['勇敢', '正直', '冷静'],
    innerState: { goal: '修炼', emotion: '平静', attitudes: {} },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
    ...overrides,
  }
}

function makeFaction(overrides: Partial<Faction> = {}): Faction {
  return {
    id: 'faction-1',
    name: '测试门派',
    philosophy: '以和为贵',
    region: '中原',
    prestige: 50,
    status: 'normal',
    memberIds: ['npc-1'],
    leaderNpcId: 'npc-1',
    foundedMonth: 1,
    dissolvedMonth: null,
    ...overrides,
  }
}

function makeWorldState(overrides: Partial<WorldState> = {}): WorldState {
  return {
    currentMonth: 1,
    factions: { 'faction-1': makeFaction() },
    npcs: { 'npc-1': makeNPC() },
    interventionsThisMonth: 0,
    speed: 'medium',
    isPaused: false,
    version: '1.0.0',
    ...overrides,
  }
}

function makeEvent(overrides: Partial<GameEvent> = {}): GameEvent {
  return {
    id: 'event-1',
    month: 1,
    title: '测试事件',
    description: '一场测试',
    type: 'other',
    involvedNpcIds: [],
    involvedFactionIds: [],
    prestigeChanges: {},
    isPlayerIntervention: false,
    ...overrides,
  }
}

/** Create a mock GameStore */
function makeMockStore(worldState: WorldState | null = makeWorldState()) {
  const events: GameEvent[] = []
  const interventions: import('../types').PlayerIntervention[] = []

  const store = {
    worldState,
    events,
    interventions,
    updateFactionPrestige: vi.fn((factionId: string, delta: number) => {
      if (!store.worldState) return
      const faction = store.worldState.factions[factionId]
      if (!faction) return
      faction.prestige = Math.max(0, Math.min(100, faction.prestige + delta))
    }),
    updateFactionStatus: vi.fn(),
    dissolveFaction: vi.fn(),
    updateNPCInnerState: vi.fn(),
    updateNPCRelationship: vi.fn(),
    updateNPCTrait: vi.fn(),
    markNPCDeceased: vi.fn(),
    appendEvents: vi.fn((newEvents: GameEvent[]) => {
      events.push(...newEvents)
    }),
    addIntervention: vi.fn(),
    getRemainingInterventions: vi.fn(() => 2),
    addTokens: vi.fn(),
    resetMonthlyTokens: vi.fn(),
  }
  return store
}

/** Extract actions from a mock store for WorldSimulator */
function makeActions(store: ReturnType<typeof makeMockStore>) {
  return {
    resetMonthlyTokens: store.resetMonthlyTokens,
    addTokens: store.addTokens,
    updateFactionPrestige: store.updateFactionPrestige,
    appendEvents: store.appendEvents,
    updateNPCInnerState: store.updateNPCInnerState,
  }
}

/** Create a mock AIEngine */
function makeMockAIEngine(events: GameEvent[] = []) {
  return {
    generateInitialWorld: vi.fn(),
    generateMonthlyEvents: vi.fn().mockResolvedValue(events),
    generateMonthlyEventsWithIntervention: vi.fn().mockResolvedValue(events),
    updateNPCInnerState: vi.fn(),
    testConnection: vi.fn(),
  }
}

// ─── Task 6.8: Unit Tests ─────────────────────────────────────────────────────

describe('WorldSimulator – Unit Tests (Task 6.8)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  // ── Clock advances month on each tick ──────────────────────────────────────

  it('advances month on each clock tick', async () => {
    const worldState = makeWorldState({ currentMonth: 1 })
    const store = makeMockStore(worldState)
    const aiEngine = makeMockAIEngine()
    const sim = new WorldSimulator(aiEngine as any, store as any, makeActions(store))

    sim.start()

    // Advance time by one medium interval (30s)
    await vi.advanceTimersByTimeAsync(SPEED_INTERVALS.medium)

    expect(worldState.currentMonth).toBe(2)
    expect(aiEngine.generateMonthlyEvents).toHaveBeenCalledTimes(1)
  })

  it('advances month multiple times over multiple ticks', async () => {
    const worldState = makeWorldState({ currentMonth: 1 })
    const store = makeMockStore(worldState)
    const aiEngine = makeMockAIEngine()
    const sim = new WorldSimulator(aiEngine as any, store as any, makeActions(store))

    sim.start()

    await vi.advanceTimersByTimeAsync(SPEED_INTERVALS.medium * 3)

    expect(worldState.currentMonth).toBe(4)
    expect(aiEngine.generateMonthlyEvents).toHaveBeenCalledTimes(3)
  })

  // ── Pause stops the clock ──────────────────────────────────────────────────

  it('pause stops the clock from advancing', async () => {
    const worldState = makeWorldState({ currentMonth: 1 })
    const store = makeMockStore(worldState)
    const aiEngine = makeMockAIEngine()
    const sim = new WorldSimulator(aiEngine as any, store as any, makeActions(store))

    sim.start()
    sim.pause()

    await vi.advanceTimersByTimeAsync(SPEED_INTERVALS.medium * 5)

    // Month should not have advanced after pause
    expect(worldState.currentMonth).toBe(1)
    expect(aiEngine.generateMonthlyEvents).not.toHaveBeenCalled()
  })

  it('pause sets isPaused to true', () => {
    const worldState = makeWorldState()
    const store = makeMockStore(worldState)
    const aiEngine = makeMockAIEngine()
    const sim = new WorldSimulator(aiEngine as any, store as any, makeActions(store))

    sim.start()
    sim.pause()

    expect(worldState.isPaused).toBe(true)
  })

  // ── Resume restarts the clock ──────────────────────────────────────────────

  it('resume restarts the clock after pause', async () => {
    const worldState = makeWorldState({ currentMonth: 1 })
    const store = makeMockStore(worldState)
    const aiEngine = makeMockAIEngine()
    const sim = new WorldSimulator(aiEngine as any, store as any, makeActions(store))

    sim.start()
    sim.pause()

    // Time passes while paused – should not advance
    await vi.advanceTimersByTimeAsync(SPEED_INTERVALS.medium * 2)
    expect(worldState.currentMonth).toBe(1)

    sim.resume()

    // Now time advances again
    await vi.advanceTimersByTimeAsync(SPEED_INTERVALS.medium)
    expect(worldState.currentMonth).toBe(2)
  })

  it('resume sets isPaused to false', () => {
    const worldState = makeWorldState()
    const store = makeMockStore(worldState)
    const aiEngine = makeMockAIEngine()
    const sim = new WorldSimulator(aiEngine as any, store as any, makeActions(store))

    sim.start()
    sim.pause()
    sim.resume()

    expect(worldState.isPaused).toBe(false)
  })

  // ── Speed change updates interval timing ──────────────────────────────────

  it('setSpeed changes the tick interval', async () => {
    const worldState = makeWorldState({ currentMonth: 1 })
    const store = makeMockStore(worldState)
    const aiEngine = makeMockAIEngine()
    const sim = new WorldSimulator(aiEngine as any, store as any, makeActions(store))

    sim.start()
    sim.setSpeed('fast') // 10s interval

    // Advance 10 seconds – should tick once at fast speed
    await vi.advanceTimersByTimeAsync(SPEED_INTERVALS.fast)
    expect(worldState.currentMonth).toBe(2)
  })

  it('setSpeed updates worldState.speed', () => {
    const worldState = makeWorldState()
    const store = makeMockStore(worldState)
    const aiEngine = makeMockAIEngine()
    const sim = new WorldSimulator(aiEngine as any, store as any, makeActions(store))

    sim.setSpeed('slow')
    expect(worldState.speed).toBe('slow')

    sim.setSpeed('fast')
    expect(worldState.speed).toBe('fast')
  })

  it('slow speed uses 60s interval', async () => {
    const worldState = makeWorldState({ currentMonth: 1 })
    const store = makeMockStore(worldState)
    const aiEngine = makeMockAIEngine()
    const sim = new WorldSimulator(aiEngine as any, store as any, makeActions(store))

    sim.setSpeed('slow')
    sim.start()

    // 59 seconds – should not tick yet
    await vi.advanceTimersByTimeAsync(59_000)
    expect(worldState.currentMonth).toBe(1)

    // 1 more second – should tick
    await vi.advanceTimersByTimeAsync(1_000)
    expect(worldState.currentMonth).toBe(2)
  })

  // ── AI failure skips events but still advances month ──────────────────────

  it('AI failure skips events but still advances month', async () => {
    const worldState = makeWorldState({ currentMonth: 1 })
    const store = makeMockStore(worldState)
    const aiEngine = {
      ...makeMockAIEngine(),
      generateMonthlyEvents: vi.fn().mockRejectedValue(new Error('AI 调用失败')),
    }
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const sim = new WorldSimulator(aiEngine as any, store as any, makeActions(store))

    await sim.advanceMonth()

    // Month should still advance
    expect(worldState.currentMonth).toBe(2)
    // No events should be appended
    expect(store.appendEvents).not.toHaveBeenCalled()
    // Error should be logged
    expect(consoleSpy).toHaveBeenCalled()

    consoleSpy.mockRestore()
  })

  it('AI failure does not throw', async () => {
    const worldState = makeWorldState({ currentMonth: 1 })
    const store = makeMockStore(worldState)
    const aiEngine = {
      ...makeMockAIEngine(),
      generateMonthlyEvents: vi.fn().mockRejectedValue(new Error('Network error')),
    }
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const sim = new WorldSimulator(aiEngine as any, store as any, makeActions(store))

    // Should not throw
    await expect(sim.advanceMonth()).resolves.toBeUndefined()
  })

  // ── advanceMonth resets interventionsThisMonth ────────────────────────────

  it('advanceMonth resets interventionsThisMonth to 0', async () => {
    const worldState = makeWorldState({ currentMonth: 1, interventionsThisMonth: 2 })
    const store = makeMockStore(worldState)
    const aiEngine = makeMockAIEngine()
    const sim = new WorldSimulator(aiEngine as any, store as any, makeActions(store))

    await sim.advanceMonth()

    expect(worldState.interventionsThisMonth).toBe(0)
  })

  // ── applyEvents applies prestige changes ──────────────────────────────────

  it('applyEvents applies prestige changes to factions', () => {
    const worldState = makeWorldState()
    const store = makeMockStore(worldState)
    const aiEngine = makeMockAIEngine()
    const sim = new WorldSimulator(aiEngine as any, store as any, makeActions(store))

    const event = makeEvent({
      prestigeChanges: { 'faction-1': -20 },
    })

    sim.applyEvents([event])

    expect(store.updateFactionPrestige).toHaveBeenCalledWith('faction-1', -20)
    expect(store.appendEvents).toHaveBeenCalledWith([event])
  })

  it('applyEvents appends events to store', () => {
    const worldState = makeWorldState()
    const store = makeMockStore(worldState)
    const aiEngine = makeMockAIEngine()
    const sim = new WorldSimulator(aiEngine as any, store as any, makeActions(store))

    const events = [makeEvent({ id: 'e1' }), makeEvent({ id: 'e2' })]
    sim.applyEvents(events)

    expect(store.appendEvents).toHaveBeenCalledWith(events)
  })

  // ── start() is idempotent ─────────────────────────────────────────────────

  it('calling start() twice does not create duplicate intervals', async () => {
    const worldState = makeWorldState({ currentMonth: 1 })
    const store = makeMockStore(worldState)
    const aiEngine = makeMockAIEngine()
    const sim = new WorldSimulator(aiEngine as any, store as any, makeActions(store))

    sim.start()
    sim.start() // second call should be ignored

    await vi.advanceTimersByTimeAsync(SPEED_INTERVALS.medium)

    // Should only tick once
    expect(worldState.currentMonth).toBe(2)
  })
})

// ─── Task 6.9: Property 1 – NPC 关系值范围不变式 ──────────────────────────────

describe('Property 1: NPC关系值范围不变式 (Task 6.9)', () => {
  // Feature: ai-wuxia-world, Property 1: NPC关系值范围不变式
  // Validates: Requirements 5.3

  it('clampRelationship always returns a value in [-100, 100]', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -100, max: 100 }), // current value (valid range)
        fc.integer({ min: -200, max: 200 }),  // delta (can be large)
        (current, delta) => {
          const result = clampRelationship(current, delta)
          expect(result).toBeGreaterThanOrEqual(-100)
          expect(result).toBeLessThanOrEqual(100)
        }
      ),
      { numRuns: 100 }
    )
  })

  it('clampRelationship result equals current+delta when within bounds', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -50, max: 50 }),
        fc.integer({ min: -40, max: 40 }),
        (current, delta) => {
          const result = clampRelationship(current, delta)
          const unclamped = current + delta
          if (unclamped >= -100 && unclamped <= 100) {
            expect(result).toBe(unclamped)
          }
        }
      ),
      { numRuns: 100 }
    )
  })

  it('clampRelationship is idempotent: applying zero delta returns same value', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -100, max: 100 }),
        (current) => {
          expect(clampRelationship(current, 0)).toBe(current)
        }
      ),
      { numRuns: 100 }
    )
  })
})

// ─── Task 6.10: Property 2 – 武功等级上限不变式 ───────────────────────────────

describe('Property 2: 武功等级上限不变式 (Task 6.10)', () => {
  // Feature: ai-wuxia-world, Property 2: 武功等级上限不变式
  // Validates: Requirements 5.4

  it('clampMartialLevel always returns a value in [1, 10]', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }),  // current level (valid range)
        fc.integer({ min: -20, max: 20 }), // delta
        (current, delta) => {
          const result = clampMartialLevel(current, delta)
          expect(result).toBeGreaterThanOrEqual(1)
          expect(result).toBeLessThanOrEqual(10)
        }
      ),
      { numRuns: 100 }
    )
  })

  it('clampMartialLevel result equals current+delta when within bounds', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 3, max: 7 }),
        fc.integer({ min: -2, max: 2 }),
        (current, delta) => {
          const result = clampMartialLevel(current, delta)
          const unclamped = current + delta
          if (unclamped >= 1 && unclamped <= 10) {
            expect(result).toBe(unclamped)
          }
        }
      ),
      { numRuns: 100 }
    )
  })

  it('clampMartialLevel never goes below 1 even with large negative delta', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }),
        fc.integer({ min: -100, max: -1 }),
        (current, delta) => {
          const result = clampMartialLevel(current, delta)
          expect(result).toBeGreaterThanOrEqual(1)
        }
      ),
      { numRuns: 100 }
    )
  })

  it('clampMartialLevel never exceeds 10 even with large positive delta', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }),
        fc.integer({ min: 1, max: 100 }),
        (current, delta) => {
          const result = clampMartialLevel(current, delta)
          expect(result).toBeLessThanOrEqual(10)
        }
      ),
      { numRuns: 100 }
    )
  })
})

// ─── Task 6.11: Property 3 – 门派声望值范围不变式 ─────────────────────────────

describe('Property 3: 门派声望值范围不变式 (Task 6.11)', () => {
  // Feature: ai-wuxia-world, Property 3: 门派声望值范围不变式
  // Validates: Requirements 4.5

  it('applyPrestigeChange always returns prestige in [0, 100]', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100 }),   // current prestige
        fc.integer({ min: -100, max: 100 }), // delta
        (current, delta) => {
          const { prestige } = applyPrestigeChange(current, delta)
          expect(prestige).toBeGreaterThanOrEqual(0)
          expect(prestige).toBeLessThanOrEqual(100)
        }
      ),
      { numRuns: 100 }
    )
  })

  it('status matches thresholds: < 10 → declining, > 90 → thriving, else normal', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100 }),
        fc.integer({ min: -100, max: 100 }),
        (current, delta) => {
          const { prestige, status } = applyPrestigeChange(current, delta)
          if (prestige === 0) {
            expect(status).toBe('dissolved')
          } else if (prestige < 10) {
            expect(status).toBe('declining')
          } else if (prestige > 90) {
            expect(status).toBe('thriving')
          } else {
            expect(status).toBe('normal')
          }
        }
      ),
      { numRuns: 100 }
    )
  })

  it('prestige = 0 results in dissolved status', () => {
    const { prestige, status } = applyPrestigeChange(5, -10)
    expect(prestige).toBe(0)
    expect(status).toBe('dissolved')
  })

  it('prestige = 100 results in thriving status', () => {
    const { prestige, status } = applyPrestigeChange(95, 10)
    expect(prestige).toBe(100)
    expect(status).toBe('thriving')
  })
})

// ─── Task 6.12: Property 5 – NPC 性格特征单次修改上限 ─────────────────────────

describe('Property 5: NPC性格特征单次修改上限 (Task 6.12)', () => {
  // Feature: ai-wuxia-world, Property 5: NPC性格特征单次修改上限
  // Validates: Requirements 5.2

  it('applyTraitChange changes at most 1 trait', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ minLength: 1, maxLength: 10 }), { minLength: 1, maxLength: 10 }),
        fc.string({ minLength: 1, maxLength: 10 }),
        fc.string({ minLength: 1, maxLength: 10 }),
        (traits, oldTrait, newTrait) => {
          const result = applyTraitChange(traits, oldTrait, newTrait)

          // Count differences
          const maxLen = Math.max(traits.length, result.length)
          let diffCount = 0
          for (let i = 0; i < maxLen; i++) {
            if (traits[i] !== result[i]) diffCount++
          }
          diffCount += Math.abs(traits.length - result.length)

          expect(diffCount).toBeLessThanOrEqual(1)
        }
      ),
      { numRuns: 100 }
    )
  })

  it('applyTraitChange preserves array length', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ minLength: 1, maxLength: 10 }), { minLength: 1, maxLength: 10 }),
        fc.string({ minLength: 1, maxLength: 10 }),
        fc.string({ minLength: 1, maxLength: 10 }),
        (traits, oldTrait, newTrait) => {
          const result = applyTraitChange(traits, oldTrait, newTrait)
          expect(result.length).toBe(traits.length)
        }
      ),
      { numRuns: 100 }
    )
  })

  it('applyTraitChange does not modify original array', () => {
    const traits = ['勇敢', '正直', '冷静']
    const original = [...traits]
    applyTraitChange(traits, '勇敢', '鲁莽')
    expect(traits).toEqual(original)
  })

  it('applyTraitChange replaces the correct trait', () => {
    const traits = ['勇敢', '正直', '冷静']
    const result = applyTraitChange(traits, '正直', '狡猾')
    expect(result).toEqual(['勇敢', '狡猾', '冷静'])
  })

  it('applyTraitChange returns unchanged array when oldTrait not found', () => {
    const traits = ['勇敢', '正直', '冷静']
    const result = applyTraitChange(traits, '不存在', '新特征')
    expect(result).toEqual(traits)
  })
})

// ─── Task 6.13: Property 7 – 门派解散后成员归属一致性 ─────────────────────────

describe('Property 7: 门派解散后成员归属一致性 (Task 6.13)', () => {
  // Feature: ai-wuxia-world, Property 7: 门派解散后成员归属一致性
  // Validates: Requirements 5.6

  it('dissolveFactionMembers sets all member factionIds to null', () => {
    fc.assert(
      fc.property(
        // Generate a list of NPCs with some belonging to the faction
        fc.array(
          fc.record({
            id: fc.uuid(),
            factionId: fc.oneof(
              fc.constant('faction-to-dissolve'),
              fc.constant('other-faction'),
              fc.constant(null)
            ),
          }),
          { minLength: 0, maxLength: 20 }
        ),
        (npcs) => {
          const memberIds = npcs
            .filter((n) => n.factionId === 'faction-to-dissolve')
            .map((n) => n.id)

          const result = dissolveFactionMembers(npcs, memberIds)

          // All former members must have factionId = null
          for (const npc of result) {
            if (memberIds.includes(npc.id)) {
              expect(npc.factionId).toBeNull()
            }
          }
        }
      ),
      { numRuns: 100 }
    )
  })

  it('dissolveFactionMembers does not affect non-members', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.uuid(),
            factionId: fc.oneof(
              fc.constant('faction-to-dissolve'),
              fc.constant('other-faction'),
              fc.constant(null)
            ),
          }),
          { minLength: 0, maxLength: 20 }
        ),
        (npcs) => {
          const memberIds = npcs
            .filter((n) => n.factionId === 'faction-to-dissolve')
            .map((n) => n.id)

          const result = dissolveFactionMembers(npcs, memberIds)

          // Non-members should retain their original factionId
          for (let i = 0; i < npcs.length; i++) {
            if (!memberIds.includes(npcs[i].id)) {
              expect(result[i].factionId).toBe(npcs[i].factionId)
            }
          }
        }
      ),
      { numRuns: 100 }
    )
  })

  it('no member NPC still points to the dissolved faction after dissolution', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.uuid(),
            factionId: fc.oneof(
              fc.constant('faction-to-dissolve'),
              fc.constant('other-faction'),
              fc.constant(null)
            ),
          }),
          { minLength: 1, maxLength: 20 }
        ),
        (npcs) => {
          const memberIds = npcs
            .filter((n) => n.factionId === 'faction-to-dissolve')
            .map((n) => n.id)

          const result = dissolveFactionMembers(npcs, memberIds)

          // No NPC in result should still have 'faction-to-dissolve' as factionId
          // if they were a member
          const memberSet = new Set(memberIds)
          for (const npc of result) {
            if (memberSet.has(npc.id)) {
              expect(npc.factionId).not.toBe('faction-to-dissolve')
            }
          }
        }
      ),
      { numRuns: 100 }
    )
  })

  it('dissolveFactionMembers does not mutate the original array', () => {
    const npcs = [
      { id: 'npc-1', factionId: 'faction-to-dissolve' },
      { id: 'npc-2', factionId: 'other-faction' },
    ]
    const memberIds = ['npc-1']
    const original = npcs.map((n) => ({ ...n }))

    dissolveFactionMembers(npcs, memberIds)

    // Original should be unchanged
    expect(npcs[0].factionId).toBe('faction-to-dissolve')
    expect(npcs).toEqual(original)
  })
})
