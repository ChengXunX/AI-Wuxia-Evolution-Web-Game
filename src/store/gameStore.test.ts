// GameStore unit tests — Task 4.7
// Tests for all actions in useGameStore

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useGameStore } from './gameStore'
import type { WorldState, Faction, NPC, NPCInnerState, GameEvent, PlayerIntervention } from '../types'

// ── Mock StorageLayer ─────────────────────────────────────────────────────────

vi.mock('../storage/StorageLayer', () => {
  return {
    StorageLayer: vi.fn().mockImplementation(() => ({
      loadGameState: vi.fn().mockResolvedValue(null),
      loadEvents: vi.fn().mockResolvedValue([]),
      exportToJSON: vi.fn().mockResolvedValue(
        JSON.stringify({ worldState: null, events: [], interventions: [] }),
      ),
    })),
  }
})

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeFaction(overrides: Partial<Faction> = {}): Faction {
  return {
    id: 'faction-1',
    name: '峨眉派',
    philosophy: '慈悲为怀',
    region: '四川',
    prestige: 50,
    status: 'normal',
    memberIds: [],
    leaderNpcId: null,
    foundedMonth: 1,
    dissolvedMonth: null,
    ...overrides,
  }
}

function makeNPC(overrides: Partial<NPC> = {}): NPC {
  return {
    id: 'npc-1',
    name: '张三',
    factionId: 'faction-1',
    martialLevel: 5,
    traits: ['勇敢', '正直', '热血'],
    innerState: { goal: '成为武林盟主', emotion: '激昂', attitudes: {} },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
    ...overrides,
  }
}

function makeWorldState(overrides: Partial<WorldState> = {}): WorldState {
  return {
    currentMonth: 10,
    factions: {},
    npcs: {},
    interventionsThisMonth: 0,
    speed: 'medium',
    isPaused: false,
    version: '1.0.0',
    ...overrides,
  }
}

function makeGameEvent(overrides: Partial<GameEvent> = {}): GameEvent {
  return {
    id: 'event-1',
    month: 10,
    title: '武林大会',
    description: '各派高手齐聚华山',
    type: 'martial_tournament',
    involvedNpcIds: [],
    involvedFactionIds: [],
    prestigeChanges: {},
    isPlayerIntervention: false,
    ...overrides,
  }
}

function makeIntervention(overrides: Partial<PlayerIntervention> = {}): PlayerIntervention {
  return {
    id: 'intervention-1',
    month: 10,
    type: 'npc_command',
    targetNpcId: 'npc-1',
    content: '秘密指令',
    appliedMonth: 10,
    ...overrides,
  }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('useGameStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  // ── updateFactionPrestige ──────────────────────────────────────────────────

  describe('updateFactionPrestige', () => {
    it('increases prestige by delta', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({
        factions: { 'faction-1': makeFaction({ prestige: 50 }) },
      })
      store.updateFactionPrestige('faction-1', 20)
      expect(store.worldState!.factions['faction-1'].prestige).toBe(70)
    })

    it('decreases prestige by delta', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({
        factions: { 'faction-1': makeFaction({ prestige: 50 }) },
      })
      store.updateFactionPrestige('faction-1', -30)
      expect(store.worldState!.factions['faction-1'].prestige).toBe(20)
    })

    it('clamps prestige to maximum 100', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({
        factions: { 'faction-1': makeFaction({ prestige: 90 }) },
      })
      store.updateFactionPrestige('faction-1', 50)
      expect(store.worldState!.factions['faction-1'].prestige).toBe(100)
    })

    it('clamps prestige to minimum 0', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({
        factions: { 'faction-1': makeFaction({ prestige: 5 }) },
      })
      store.updateFactionPrestige('faction-1', -100)
      expect(store.worldState!.factions['faction-1'].prestige).toBe(0)
    })

    it('sets status to "thriving" when prestige > 90', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({
        factions: { 'faction-1': makeFaction({ prestige: 85 }) },
      })
      store.updateFactionPrestige('faction-1', 10)
      expect(store.worldState!.factions['faction-1'].status).toBe('thriving')
    })

    it('sets status to "declining" when prestige < 10', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({
        factions: { 'faction-1': makeFaction({ prestige: 15 }) },
      })
      store.updateFactionPrestige('faction-1', -10)
      expect(store.worldState!.factions['faction-1'].status).toBe('declining')
    })

    it('sets status to "normal" when prestige is between 10 and 90 inclusive', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({
        factions: { 'faction-1': makeFaction({ prestige: 5, status: 'declining' }) },
      })
      store.updateFactionPrestige('faction-1', 50)
      expect(store.worldState!.factions['faction-1'].status).toBe('normal')
    })

    it('dissolves faction when prestige reaches 0', () => {
      const npc = makeNPC({ id: 'npc-1', factionId: 'faction-1' })
      const faction = makeFaction({ prestige: 5, memberIds: ['npc-1'] })
      const store = useGameStore()
      store.worldState = makeWorldState({
        currentMonth: 10,
        factions: { 'faction-1': faction },
        npcs: { 'npc-1': npc },
      })
      store.updateFactionPrestige('faction-1', -10)
      expect(store.worldState!.factions['faction-1'].status).toBe('dissolved')
      expect(store.worldState!.factions['faction-1'].dissolvedMonth).toBe(10)
      expect(store.worldState!.npcs['npc-1'].factionId).toBeNull()
    })

    it('does nothing when worldState is null', () => {
      const store = useGameStore()
      expect(() => store.updateFactionPrestige('faction-1', 10)).not.toThrow()
    })

    it('does nothing when faction does not exist', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({ factions: {} })
      expect(() => store.updateFactionPrestige('nonexistent', 10)).not.toThrow()
    })
  })

  // ── updateFactionStatus ────────────────────────────────────────────────────

  describe('updateFactionStatus', () => {
    it('sets faction status directly', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({
        factions: { 'faction-1': makeFaction({ status: 'normal' }) },
      })
      store.updateFactionStatus('faction-1', 'thriving')
      expect(store.worldState!.factions['faction-1'].status).toBe('thriving')
    })
  })

  // ── dissolveFaction ────────────────────────────────────────────────────────

  describe('dissolveFaction', () => {
    it('sets faction status to dissolved', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({
        factions: { 'faction-1': makeFaction() },
      })
      store.dissolveFaction('faction-1')
      expect(store.worldState!.factions['faction-1'].status).toBe('dissolved')
    })

    it('sets dissolvedMonth to currentMonth', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({
        currentMonth: 42,
        factions: { 'faction-1': makeFaction() },
      })
      store.dissolveFaction('faction-1')
      expect(store.worldState!.factions['faction-1'].dissolvedMonth).toBe(42)
    })

    it('sets all member NPCs factionId to null', () => {
      const npc1 = makeNPC({ id: 'npc-1', factionId: 'faction-1' })
      const npc2 = makeNPC({ id: 'npc-2', factionId: 'faction-1' })
      const faction = makeFaction({ memberIds: ['npc-1', 'npc-2'] })
      const store = useGameStore()
      store.worldState = makeWorldState({
        factions: { 'faction-1': faction },
        npcs: { 'npc-1': npc1, 'npc-2': npc2 },
      })
      store.dissolveFaction('faction-1')
      expect(store.worldState!.npcs['npc-1'].factionId).toBeNull()
      expect(store.worldState!.npcs['npc-2'].factionId).toBeNull()
    })
  })

  // ── updateNPCInnerState ────────────────────────────────────────────────────

  describe('updateNPCInnerState', () => {
    it('updates NPC inner state', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({
        npcs: { 'npc-1': makeNPC() },
      })
      const newInnerState: NPCInnerState = {
        goal: '复仇',
        emotion: '愤怒',
        attitudes: { 'npc-2': '仇恨' },
      }
      store.updateNPCInnerState('npc-1', newInnerState)
      expect(store.worldState!.npcs['npc-1'].innerState).toEqual(newInnerState)
    })

    it('does nothing when NPC does not exist', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({ npcs: {} })
      const innerState: NPCInnerState = { goal: '复仇', emotion: '愤怒', attitudes: {} }
      expect(() => store.updateNPCInnerState('nonexistent', innerState)).not.toThrow()
    })
  })

  // ── updateNPCRelationship ──────────────────────────────────────────────────

  describe('updateNPCRelationship', () => {
    it('increases relationship value by delta', () => {
      const npc = makeNPC({ relationships: { 'npc-2': 30 } })
      const store = useGameStore()
      store.worldState = makeWorldState({ npcs: { 'npc-1': npc } })
      store.updateNPCRelationship('npc-1', 'npc-2', 20)
      expect(store.worldState!.npcs['npc-1'].relationships['npc-2']).toBe(50)
    })

    it('decreases relationship value by delta', () => {
      const npc = makeNPC({ relationships: { 'npc-2': 30 } })
      const store = useGameStore()
      store.worldState = makeWorldState({ npcs: { 'npc-1': npc } })
      store.updateNPCRelationship('npc-1', 'npc-2', -50)
      expect(store.worldState!.npcs['npc-1'].relationships['npc-2']).toBe(-20)
    })

    it('clamps relationship to maximum 100', () => {
      const npc = makeNPC({ relationships: { 'npc-2': 80 } })
      const store = useGameStore()
      store.worldState = makeWorldState({ npcs: { 'npc-1': npc } })
      store.updateNPCRelationship('npc-1', 'npc-2', 50)
      expect(store.worldState!.npcs['npc-1'].relationships['npc-2']).toBe(100)
    })

    it('clamps relationship to minimum -100', () => {
      const npc = makeNPC({ relationships: { 'npc-2': -80 } })
      const store = useGameStore()
      store.worldState = makeWorldState({ npcs: { 'npc-1': npc } })
      store.updateNPCRelationship('npc-1', 'npc-2', -50)
      expect(store.worldState!.npcs['npc-1'].relationships['npc-2']).toBe(-100)
    })

    it('initializes relationship from 0 when not previously set', () => {
      const npc = makeNPC({ relationships: {} })
      const store = useGameStore()
      store.worldState = makeWorldState({ npcs: { 'npc-1': npc } })
      store.updateNPCRelationship('npc-1', 'npc-2', 40)
      expect(store.worldState!.npcs['npc-1'].relationships['npc-2']).toBe(40)
    })

    it('does nothing when NPC does not exist', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({ npcs: {} })
      expect(() => store.updateNPCRelationship('nonexistent', 'npc-2', 10)).not.toThrow()
    })
  })

  // ── updateNPCTrait ─────────────────────────────────────────────────────────

  describe('updateNPCTrait', () => {
    it('replaces exactly one trait', () => {
      const npc = makeNPC({ traits: ['勇敢', '正直', '热血'] })
      const store = useGameStore()
      store.worldState = makeWorldState({ npcs: { 'npc-1': npc } })
      store.updateNPCTrait('npc-1', '正直', '狡猾')
      expect(store.worldState!.npcs['npc-1'].traits).toEqual(['勇敢', '狡猾', '热血'])
    })

    it('does not change traits count', () => {
      const npc = makeNPC({ traits: ['勇敢', '正直', '热血'] })
      const store = useGameStore()
      store.worldState = makeWorldState({ npcs: { 'npc-1': npc } })
      store.updateNPCTrait('npc-1', '勇敢', '懦弱')
      expect(store.worldState!.npcs['npc-1'].traits).toHaveLength(3)
    })

    it('does nothing when old trait is not found', () => {
      const npc = makeNPC({ traits: ['勇敢', '正直', '热血'] })
      const store = useGameStore()
      store.worldState = makeWorldState({ npcs: { 'npc-1': npc } })
      store.updateNPCTrait('npc-1', '不存在的特征', '新特征')
      expect(store.worldState!.npcs['npc-1'].traits).toEqual(['勇敢', '正直', '热血'])
    })

    it('replaces only the first occurrence when trait appears multiple times', () => {
      const npc = makeNPC({ traits: ['勇敢', '勇敢', '热血'] })
      const store = useGameStore()
      store.worldState = makeWorldState({ npcs: { 'npc-1': npc } })
      store.updateNPCTrait('npc-1', '勇敢', '懦弱')
      expect(store.worldState!.npcs['npc-1'].traits).toEqual(['懦弱', '勇敢', '热血'])
    })
  })

  // ── markNPCDeceased ────────────────────────────────────────────────────────

  describe('markNPCDeceased', () => {
    it('sets NPC status to deceased', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({
        npcs: { 'npc-1': makeNPC({ status: 'alive' }) },
      })
      store.markNPCDeceased('npc-1')
      expect(store.worldState!.npcs['npc-1'].status).toBe('deceased')
    })

    it('sets diedMonth to currentMonth', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({
        currentMonth: 25,
        npcs: { 'npc-1': makeNPC() },
      })
      store.markNPCDeceased('npc-1')
      expect(store.worldState!.npcs['npc-1'].diedMonth).toBe(25)
    })

    it('does nothing when NPC does not exist', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({ npcs: {} })
      expect(() => store.markNPCDeceased('nonexistent')).not.toThrow()
    })
  })

  // ── appendEvents ───────────────────────────────────────────────────────────

  describe('appendEvents', () => {
    it('appends events to the events array', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({ npcs: {} })
      const event1 = makeGameEvent({ id: 'event-1' })
      const event2 = makeGameEvent({ id: 'event-2' })
      store.appendEvents([event1, event2])
      expect(store.events).toHaveLength(2)
      expect(store.events[0].id).toBe('event-1')
      expect(store.events[1].id).toBe('event-2')
    })

    it('adds event IDs to involved NPCs eventHistory', () => {
      const npc = makeNPC({ id: 'npc-1', eventHistory: [] })
      const store = useGameStore()
      store.worldState = makeWorldState({ npcs: { 'npc-1': npc } })
      const event = makeGameEvent({ id: 'event-42', involvedNpcIds: ['npc-1'] })
      store.appendEvents([event])
      expect(store.worldState!.npcs['npc-1'].eventHistory).toContain('event-42')
    })

    it('does not add event ID to NPCs not involved', () => {
      const npc1 = makeNPC({ id: 'npc-1', eventHistory: [] })
      const npc2 = makeNPC({ id: 'npc-2', eventHistory: [] })
      const store = useGameStore()
      store.worldState = makeWorldState({ npcs: { 'npc-1': npc1, 'npc-2': npc2 } })
      const event = makeGameEvent({ id: 'event-1', involvedNpcIds: ['npc-1'] })
      store.appendEvents([event])
      expect(store.worldState!.npcs['npc-2'].eventHistory).toHaveLength(0)
    })

    it('handles multiple events updating multiple NPCs', () => {
      const npc1 = makeNPC({ id: 'npc-1', eventHistory: [] })
      const npc2 = makeNPC({ id: 'npc-2', eventHistory: [] })
      const store = useGameStore()
      store.worldState = makeWorldState({ npcs: { 'npc-1': npc1, 'npc-2': npc2 } })
      const event1 = makeGameEvent({ id: 'event-1', involvedNpcIds: ['npc-1'] })
      const event2 = makeGameEvent({ id: 'event-2', involvedNpcIds: ['npc-1', 'npc-2'] })
      store.appendEvents([event1, event2])
      expect(store.worldState!.npcs['npc-1'].eventHistory).toEqual(['event-1', 'event-2'])
      expect(store.worldState!.npcs['npc-2'].eventHistory).toEqual(['event-2'])
    })
  })

  // ── addIntervention ────────────────────────────────────────────────────────

  describe('addIntervention', () => {
    it('adds intervention to interventions array', () => {
      const store = useGameStore()
      store.worldState = makeWorldState()
      const intervention = makeIntervention()
      store.addIntervention(intervention)
      expect(store.interventions).toHaveLength(1)
      expect(store.interventions[0].id).toBe('intervention-1')
    })

    it('increments interventionsThisMonth', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({ interventionsThisMonth: 0 })
      store.addIntervention(makeIntervention())
      expect(store.worldState!.interventionsThisMonth).toBe(1)
    })

    it('increments interventionsThisMonth on each call', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({ interventionsThisMonth: 0 })
      store.addIntervention(makeIntervention({ id: 'i-1' }))
      store.addIntervention(makeIntervention({ id: 'i-2' }))
      expect(store.worldState!.interventionsThisMonth).toBe(2)
    })
  })

  // ── getRemainingInterventions ──────────────────────────────────────────────

  describe('getRemainingInterventions', () => {
    it('returns 2 when no interventions used', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({ interventionsThisMonth: 0 })
      expect(store.getRemainingInterventions()).toBe(2)
    })

    it('returns 1 when one intervention used', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({ interventionsThisMonth: 1 })
      expect(store.getRemainingInterventions()).toBe(1)
    })

    it('returns 0 when two interventions used', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({ interventionsThisMonth: 2 })
      expect(store.getRemainingInterventions()).toBe(0)
    })

    it('returns 0 (not negative) when interventions exceed limit', () => {
      const store = useGameStore()
      store.worldState = makeWorldState({ interventionsThisMonth: 5 })
      expect(store.getRemainingInterventions()).toBe(0)
    })

    it('returns 2 when worldState is null', () => {
      const store = useGameStore()
      store.worldState = null
      expect(store.getRemainingInterventions()).toBe(2)
    })
  })
})
