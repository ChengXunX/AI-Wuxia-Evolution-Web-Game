/**
 * End-to-end integration test: Monthly evolution flow
 * Task 16.1: Verifies the complete chain:
 *   Timer tick → AI call → State update → Store reflects changes
 *
 * Uses mocked AI engine to simulate the full flow without real API calls.
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { WorldSimulatorActions } from './WorldSimulator'
import { useGameStore } from '../store/gameStore'
import { WorldSimulator } from './WorldSimulator'
import type { WorldState, GameEvent, Faction, NPC } from '../types'

// ─── Mock AIEngine ───────────────────────────────────────────────────────────

const mockGenerateMonthlyEvents = vi.fn()
const mockGenerateMonthlyEventsWithIntervention = vi.fn()
const mockUpdateNPCInnerState = vi.fn()

function createMockAIEngine() {
  return {
    generateMonthlyEvents: mockGenerateMonthlyEvents,
    generateMonthlyEventsWithIntervention: mockGenerateMonthlyEventsWithIntervention,
    updateNPCInnerState: mockUpdateNPCInnerState,
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeFaction(overrides: Partial<Faction> = {}): Faction {
  return {
    id: 'faction-1',
    name: '峨眉派',
    philosophy: '慈悲为怀',
    region: '四川',
    prestige: 60,
    status: 'normal',
    memberIds: ['npc-1', 'npc-2'],
    leaderNpcId: 'npc-1',
    foundedMonth: 1,
    dissolvedMonth: null,
    ...overrides,
  }
}

function makeNPC(overrides: Partial<NPC> = {}): NPC {
  return {
    id: 'npc-1',
    name: '张三丰',
    factionId: 'faction-1',
    martialLevel: 8,
    traits: ['沉稳', '仁慈', '睿智'],
    innerState: { goal: '传道授业', emotion: '平静', attitudes: {} },
    relationships: { 'npc-2': 50 },
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
    ...overrides,
  }
}

function setupWorldState(): WorldState {
  return {
    currentMonth: 5,
    factions: {
      'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派', prestige: 60 }),
      'faction-2': makeFaction({ id: 'faction-2', name: '武当派', prestige: 40, memberIds: ['npc-3'] }),
    },
    npcs: {
      'npc-1': makeNPC({ id: 'npc-1', name: '张三丰', factionId: 'faction-1' }),
      'npc-2': makeNPC({ id: 'npc-2', name: '令狐冲', factionId: 'faction-1' }),
      'npc-3': makeNPC({ id: 'npc-3', name: '郭靖', factionId: 'faction-2' }),
    },
    interventionsThisMonth: 0,
    speed: 'medium',
    isPaused: false,
    version: '1.0.0',
  }
}

function makeMonthlyEvents(): GameEvent[] {
  return [
    {
      id: 'event-new-1',
      month: 6,
      title: '峨眉武当冲突',
      description: '峨眉派与武当派因领地争端爆发冲突。',
      type: 'faction_conflict',
      involvedNpcIds: ['npc-1', 'npc-3'],
      involvedFactionIds: ['faction-1', 'faction-2'],
      prestigeChanges: { 'faction-1': 10, 'faction-2': -15 },
      isPlayerIntervention: false,
    },
  ]
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeActions(store: ReturnType<typeof useGameStore>): WorldSimulatorActions {
  return {
    resetMonthlyTokens: () => store.resetMonthlyTokens(),
    addTokens: (n) => store.addTokens(n),
    updateFactionPrestige: (id, delta) => store.updateFactionPrestige(id, delta),
    appendEvents: (events) => store.appendEvents(events),
    updateNPCInnerState: (id, state) => store.updateNPCInnerState(id, state),
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('Integration: Monthly Evolution Flow', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('advances month and generates events via AI', async () => {
    const store = useGameStore()
    store.worldState = setupWorldState()
    store.events = []

    mockGenerateMonthlyEvents.mockResolvedValue(makeMonthlyEvents())

    const simulator = new WorldSimulator(createMockAIEngine() as any, store, makeActions(store))

    // Advance one month
    await simulator.advanceMonth()

    // Month should have advanced
    expect(store.worldState!.currentMonth).toBe(6)

    // Events should be appended
    expect(store.events).toHaveLength(1)
    expect(store.events[0].title).toBe('峨眉武当冲突')
  })

  it('applies prestige changes from events', async () => {
    const store = useGameStore()
    store.worldState = setupWorldState()
    store.events = []

    mockGenerateMonthlyEvents.mockResolvedValue(makeMonthlyEvents())

    const simulator = new WorldSimulator(createMockAIEngine() as any, store, makeActions(store))
    await simulator.advanceMonth()

    // Prestige should be updated
    expect(store.worldState!.factions['faction-1'].prestige).toBe(70) // 60 + 10
    expect(store.worldState!.factions['faction-2'].prestige).toBe(25) // 40 - 15
  })

  it('resets intervention count at start of new month', async () => {
    const store = useGameStore()
    store.worldState = setupWorldState()
    store.worldState.interventionsThisMonth = 2
    store.events = []

    mockGenerateMonthlyEvents.mockResolvedValue([])

    const simulator = new WorldSimulator(createMockAIEngine() as any, store, makeActions(store))
    await simulator.advanceMonth()

    expect(store.worldState!.interventionsThisMonth).toBe(0)
  })

  it('continues advancing month even when AI fails', async () => {
    const store = useGameStore()
    store.worldState = setupWorldState()
    store.events = []

    mockGenerateMonthlyEvents.mockRejectedValue(new Error('API timeout'))

    const simulator = new WorldSimulator(createMockAIEngine() as any, store, makeActions(store))
    await simulator.advanceMonth()

    // Month should still advance
    expect(store.worldState!.currentMonth).toBe(6)
    // No events should be added
    expect(store.events).toHaveLength(0)
  })

  it('uses intervention context when pending intervention exists', async () => {
    const store = useGameStore()
    store.worldState = setupWorldState()
    store.events = []
    store.interventions = [
      {
        id: 'int-1',
        month: 6, // Will be the next month after advance
        type: 'event_intervention',
        targetNpcId: null,
        content: '让武林大会提前召开',
        appliedMonth: 6,
      },
    ]

    mockGenerateMonthlyEventsWithIntervention.mockResolvedValue([
      {
        id: 'event-int-1',
        month: 6,
        title: '武林大会提前召开',
        description: '在幕后操控者的影响下，武林大会提前召开。',
        type: 'martial_tournament',
        involvedNpcIds: ['npc-1', 'npc-3'],
        involvedFactionIds: ['faction-1', 'faction-2'],
        prestigeChanges: {},
        isPlayerIntervention: true,
      },
    ])

    const simulator = new WorldSimulator(createMockAIEngine() as any, store, makeActions(store))
    await simulator.advanceMonth()

    // Should have called the intervention variant
    expect(mockGenerateMonthlyEventsWithIntervention).toHaveBeenCalled()
    expect(store.events).toHaveLength(1)
    expect(store.events[0].isPlayerIntervention).toBe(true)
  })

  it('timer-based advancement works with setInterval', async () => {
    const store = useGameStore()
    store.worldState = setupWorldState()
    store.events = []

    mockGenerateMonthlyEvents.mockResolvedValue([])

    const simulator = new WorldSimulator(createMockAIEngine() as any, store, makeActions(store))
    simulator.setSpeed('fast') // 10 seconds
    simulator.start()

    // Advance timer by 10 seconds to trigger one tick
    await vi.advanceTimersByTimeAsync(10000)

    // Month should have advanced once
    expect(store.worldState!.currentMonth).toBe(6)

    simulator.pause()
  })

  it('pause stops timer advancement', async () => {
    const store = useGameStore()
    store.worldState = setupWorldState()
    store.events = []

    mockGenerateMonthlyEvents.mockResolvedValue([])

    const simulator = new WorldSimulator(createMockAIEngine() as any, store, makeActions(store))
    simulator.setSpeed('fast')
    simulator.start()
    simulator.pause()

    const monthBefore = store.worldState!.currentMonth

    vi.advanceTimersByTime(30000)

    expect(store.worldState!.currentMonth).toBe(monthBefore)
  })

  it('faction status updates based on prestige thresholds', async () => {
    const store = useGameStore()
    store.worldState = setupWorldState()
    store.worldState.factions['faction-2'].prestige = 5 // Near declining threshold
    store.events = []

    // Event that drops prestige below 10
    mockGenerateMonthlyEvents.mockResolvedValue([
      {
        id: 'e1',
        month: 6,
        title: '武当衰落',
        description: '武当派声望大跌',
        type: 'faction_conflict',
        involvedNpcIds: [],
        involvedFactionIds: ['faction-2'],
        prestigeChanges: { 'faction-2': -3 },
        isPlayerIntervention: false,
      },
    ])

    const simulator = new WorldSimulator(createMockAIEngine() as any, store, makeActions(store))
    await simulator.advanceMonth()

    // Prestige should be 2 (5 - 3), status should be declining
    expect(store.worldState!.factions['faction-2'].prestige).toBe(2)
    expect(store.worldState!.factions['faction-2'].status).toBe('declining')
  })

  it('NPC event history is updated when events involve them', async () => {
    const store = useGameStore()
    store.worldState = setupWorldState()
    store.events = []

    mockGenerateMonthlyEvents.mockResolvedValue(makeMonthlyEvents())

    const simulator = new WorldSimulator(createMockAIEngine() as any, store, makeActions(store))
    await simulator.advanceMonth()

    // NPC-1 and NPC-3 were involved in the event
    expect(store.worldState!.npcs['npc-1'].eventHistory).toContain('event-new-1')
    expect(store.worldState!.npcs['npc-3'].eventHistory).toContain('event-new-1')
    // NPC-2 was not involved
    expect(store.worldState!.npcs['npc-2'].eventHistory).not.toContain('event-new-1')
  })
})
