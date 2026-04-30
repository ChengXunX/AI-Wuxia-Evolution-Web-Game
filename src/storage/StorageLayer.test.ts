// StorageLayer unit tests (Task 3.9) and property-based tests (Task 3.10)
// Uses fake-indexeddb to mock IndexedDB in Node/jsdom environment

import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import * as fc from 'fast-check'
import { StorageLayer } from './StorageLayer'
import type { WorldState, GameEvent, PlayerIntervention, GameSave } from '../types'

// ─── Test Helpers ─────────────────────────────────────────────────────────────

let dbCounter = 0

/** Create a fresh StorageLayer with a unique DB name to ensure test isolation */
function makeStorage(): StorageLayer {
  return new StorageLayer(`test_wuxia_db_${++dbCounter}`)
}

function makeWorldState(overrides: Partial<WorldState> = {}): WorldState {
  return {
    currentMonth: 1,
    factions: {
      f1: {
        id: 'f1',
        name: '少林寺',
        philosophy: '禅武合一',
        region: '中原',
        prestige: 80,
        status: 'thriving',
        memberIds: ['npc1'],
        leaderNpcId: 'npc1',
        foundedMonth: 1,
        dissolvedMonth: null,
      },
    },
    npcs: {
      npc1: {
        id: 'npc1',
        name: '慧远',
        factionId: 'f1',
        martialLevel: 8,
        traits: ['慈悲', '坚毅', '智慧'],
        innerState: { goal: '弘扬佛法', emotion: '平静', attitudes: {} },
        relationships: {},
        status: 'alive',
        diedMonth: null,
        eventHistory: [],
      },
    },
    interventionsThisMonth: 0,
    speed: 'medium',
    isPaused: false,
    version: '1.0.0',
    ...overrides,
  }
}

function makeEvent(overrides: Partial<GameEvent> = {}): GameEvent {
  return {
    id: `evt_${Math.random().toString(36).slice(2)}`,
    month: 1,
    title: '武林大会',
    description: '各派高手齐聚，切磋武艺。',
    type: 'martial_tournament',
    involvedNpcIds: ['npc1'],
    involvedFactionIds: ['f1'],
    prestigeChanges: { f1: 5 },
    isPlayerIntervention: false,
    ...overrides,
  }
}

function makeIntervention(overrides: Partial<PlayerIntervention> = {}): PlayerIntervention {
  return {
    id: `int_${Math.random().toString(36).slice(2)}`,
    month: 1,
    type: 'npc_command',
    targetNpcId: 'npc1',
    content: '秘密指令：联合峨眉派',
    appliedMonth: 1,
    ...overrides,
  }
}

// ─── Unit Tests (Task 3.9) ────────────────────────────────────────────────────

describe('StorageLayer', () => {
  let storage: StorageLayer

  beforeEach(() => {
    storage = makeStorage()
  })

  // ── saveGameState / loadGameState ──────────────────────────────────────────

  describe('saveGameState / loadGameState', () => {
    it('returns null when no state has been saved', async () => {
      const result = await storage.loadGameState()
      expect(result).toBeNull()
    })

    it('saveGameState then loadGameState returns equivalent state', async () => {
      const state = makeWorldState()
      await storage.saveGameState(state)
      const loaded = await storage.loadGameState()
      expect(loaded).toEqual(state)
    })

    it('overwrites previous state on second save', async () => {
      const state1 = makeWorldState({ currentMonth: 1 })
      const state2 = makeWorldState({ currentMonth: 42 })
      await storage.saveGameState(state1)
      await storage.saveGameState(state2)
      const loaded = await storage.loadGameState()
      expect(loaded?.currentMonth).toBe(42)
    })

    it('preserves nested factions and npcs correctly', async () => {
      const state = makeWorldState()
      await storage.saveGameState(state)
      const loaded = await storage.loadGameState()
      expect(loaded?.factions).toEqual(state.factions)
      expect(loaded?.npcs).toEqual(state.npcs)
    })
  })

  // ── saveEvents / loadEvents ────────────────────────────────────────────────

  describe('saveEvents / loadEvents', () => {
    it('returns empty array when no events have been saved', async () => {
      const result = await storage.loadEvents()
      expect(result).toEqual([])
    })

    it('saveEvents then loadEvents returns all events', async () => {
      const events = [
        makeEvent({ id: 'e1', month: 1 }),
        makeEvent({ id: 'e2', month: 2 }),
        makeEvent({ id: 'e3', month: 3 }),
      ]
      await storage.saveEvents(events)
      const loaded = await storage.loadEvents()
      // Order may differ; compare by id set
      expect(loaded.map((e) => e.id).sort()).toEqual(['e1', 'e2', 'e3'].sort())
    })

    it('loadEvents with limit returns only N most recent events by month', async () => {
      const events = [
        makeEvent({ id: 'e1', month: 1 }),
        makeEvent({ id: 'e2', month: 5 }),
        makeEvent({ id: 'e3', month: 3 }),
        makeEvent({ id: 'e4', month: 10 }),
        makeEvent({ id: 'e5', month: 7 }),
      ]
      await storage.saveEvents(events)
      const loaded = await storage.loadEvents(3)
      expect(loaded).toHaveLength(3)
      // Should be the 3 most recent by month: e4(10), e5(7), e2(5)
      const months = loaded.map((e) => e.month)
      expect(months).toEqual([10, 7, 5])
    })

    it('saveEvents with empty array does nothing', async () => {
      await storage.saveEvents([])
      const loaded = await storage.loadEvents()
      expect(loaded).toEqual([])
    })

    it('loadEvents with limit larger than total returns all events', async () => {
      const events = [makeEvent({ id: 'e1', month: 1 }), makeEvent({ id: 'e2', month: 2 })]
      await storage.saveEvents(events)
      const loaded = await storage.loadEvents(100)
      expect(loaded).toHaveLength(2)
    })
  })

  // ── importFromJSON with incompatible version ───────────────────────────────

  describe('importFromJSON', () => {
    it('throws error with 版本不兼容 message when version mismatches', async () => {
      const badSave: GameSave = {
        worldState: makeWorldState(),
        events: [],
        interventions: [],
        exportedAt: new Date().toISOString(),
        version: '0.9.0',
      }
      await expect(storage.importFromJSON(JSON.stringify(badSave))).rejects.toThrow('版本不兼容')
    })

    it('throws error when JSON is malformed', async () => {
      await expect(storage.importFromJSON('{not valid json')).rejects.toThrow('版本不兼容')
    })

    it('successfully imports a valid save', async () => {
      const state = makeWorldState({ currentMonth: 99 })
      const events = [makeEvent({ id: 'e1', month: 5 })]
      const interventions = [makeIntervention({ id: 'i1' })]
      const gameSave: GameSave = {
        worldState: state,
        events,
        interventions,
        exportedAt: new Date().toISOString(),
        version: '1.0.0',
      }
      await storage.importFromJSON(JSON.stringify(gameSave))
      const loaded = await storage.loadGameState()
      expect(loaded?.currentMonth).toBe(99)
      const loadedEvents = await storage.loadEvents()
      expect(loadedEvents).toHaveLength(1)
    })
  })

  // ── exportToJSON / importFromJSON round-trip ───────────────────────────────

  describe('exportToJSON / importFromJSON round-trip', () => {
    it('exportToJSON produces valid JSON that can be re-imported', async () => {
      const state = makeWorldState({ currentMonth: 7 })
      const events = [makeEvent({ id: 'e1', month: 3 }), makeEvent({ id: 'e2', month: 6 })]
      await storage.saveGameState(state)
      await storage.saveEvents(events)

      const json = await storage.exportToJSON()

      // Verify it's valid JSON
      expect(() => JSON.parse(json)).not.toThrow()

      // Re-import into a fresh storage
      const storage2 = makeStorage()
      await storage2.importFromJSON(json)

      const loadedState = await storage2.loadGameState()
      expect(loadedState?.currentMonth).toBe(7)

      const loadedEvents = await storage2.loadEvents()
      expect(loadedEvents.map((e) => e.id).sort()).toEqual(['e1', 'e2'].sort())
    })
  })

  // ── getStorageUsage ────────────────────────────────────────────────────────

  describe('getStorageUsage', () => {
    it('returns an object with used and quota numbers', async () => {
      const usage = await storage.getStorageUsage()
      expect(typeof usage.used).toBe('number')
      expect(typeof usage.quota).toBe('number')
    })
  })

  // ── debouncedSave ──────────────────────────────────────────────────────────

  describe('debouncedSave', () => {
    it('does not throw when called', () => {
      const state = makeWorldState()
      expect(() => storage.debouncedSave(state)).not.toThrow()
      // Clean up the pending timer
      storage.close()
    })
  })
})

// ─── Property-Based Tests (Task 3.10) ────────────────────────────────────────

// Feature: ai-wuxia-world, Property 6: 游戏存档序列化往返一致性
describe('StorageLayer property tests', () => {
  // ── Arbitraries ─────────────────────────────────────────────────────────────

  const npcInnerStateArb = fc.record({
    goal: fc.string({ minLength: 1, maxLength: 50 }),
    emotion: fc.string({ minLength: 1, maxLength: 30 }),
    attitudes: fc.dictionary(
      fc.string({ minLength: 1, maxLength: 10 }),
      fc.string({ minLength: 1, maxLength: 30 }),
    ),
  })

  const npcArb = fc.record({
    id: fc.string({ minLength: 1, maxLength: 10 }),
    name: fc.string({ minLength: 1, maxLength: 20 }),
    factionId: fc.option(fc.string({ minLength: 1, maxLength: 10 }), { nil: null }),
    martialLevel: fc.integer({ min: 1, max: 10 }),
    traits: fc.array(fc.string({ minLength: 1, maxLength: 20 }), { minLength: 3, maxLength: 6 }),
    innerState: npcInnerStateArb,
    relationships: fc.dictionary(
      fc.string({ minLength: 1, maxLength: 10 }),
      fc.integer({ min: -100, max: 100 }),
    ),
    status: fc.constantFrom('alive' as const, 'deceased' as const),
    diedMonth: fc.option(fc.integer({ min: 1, max: 1000 }), { nil: null }),
    eventHistory: fc.array(fc.string({ minLength: 1, maxLength: 10 }), { maxLength: 5 }),
  })

  const factionArb = fc.record({
    id: fc.string({ minLength: 1, maxLength: 10 }),
    name: fc.string({ minLength: 1, maxLength: 20 }),
    philosophy: fc.string({ minLength: 1, maxLength: 50 }),
    region: fc.string({ minLength: 1, maxLength: 20 }),
    prestige: fc.integer({ min: 0, max: 100 }),
    status: fc.constantFrom(
      'thriving' as const,
      'normal' as const,
      'declining' as const,
      'dissolved' as const,
    ),
    memberIds: fc.array(fc.string({ minLength: 1, maxLength: 10 }), { maxLength: 5 }),
    leaderNpcId: fc.option(fc.string({ minLength: 1, maxLength: 10 }), { nil: null }),
    foundedMonth: fc.integer({ min: 1, max: 100 }),
    dissolvedMonth: fc.option(fc.integer({ min: 1, max: 1000 }), { nil: null }),
  })

  const worldStateArb = fc.record({
    currentMonth: fc.integer({ min: 1, max: 1000 }),
    factions: fc
      .array(factionArb, { minLength: 1, maxLength: 3 })
      .map((arr) => Object.fromEntries(arr.map((f) => [f.id, f]))),
    npcs: fc
      .array(npcArb, { minLength: 1, maxLength: 3 })
      .map((arr) => Object.fromEntries(arr.map((n) => [n.id, n]))),
    interventionsThisMonth: fc.integer({ min: 0, max: 2 }),
    speed: fc.constantFrom('slow' as const, 'medium' as const, 'fast' as const),
    isPaused: fc.boolean(),
    version: fc.constant('1.0.0'),
  })

  const gameEventArb = fc.record({
    id: fc.uuid(),
    month: fc.integer({ min: 1, max: 1000 }),
    title: fc.string({ minLength: 1, maxLength: 30 }),
    description: fc.string({ minLength: 1, maxLength: 100 }),
    type: fc.constantFrom(
      'faction_conflict' as const,
      'hero_rise' as const,
      'martial_tournament' as const,
      'natural_disaster' as const,
      'other' as const,
    ),
    involvedNpcIds: fc.array(fc.string({ minLength: 1, maxLength: 10 }), { maxLength: 3 }),
    involvedFactionIds: fc.array(fc.string({ minLength: 1, maxLength: 10 }), { maxLength: 3 }),
    prestigeChanges: fc.dictionary(
      fc.string({ minLength: 1, maxLength: 10 }),
      fc.integer({ min: -50, max: 50 }),
    ),
    isPlayerIntervention: fc.boolean(),
  })

  const interventionArb = fc.record({
    id: fc.uuid(),
    month: fc.integer({ min: 1, max: 1000 }),
    type: fc.constantFrom('npc_command' as const, 'event_intervention' as const),
    targetNpcId: fc.option(fc.string({ minLength: 1, maxLength: 10 }), { nil: null }),
    content: fc.string({ minLength: 1, maxLength: 200 }),
    appliedMonth: fc.integer({ min: 1, max: 1000 }),
  })

  const gameSaveArb = fc.record({
    worldState: worldStateArb,
    events: fc.array(gameEventArb, { maxLength: 5 }),
    interventions: fc.array(interventionArb, { maxLength: 3 }),
    exportedAt: fc.date().map((d) => d.toISOString()),
    version: fc.constant('1.0.0'),
  })

  // ── Property 6: Serialization round-trip consistency ─────────────────────────

  it(
    // Feature: ai-wuxia-world, Property 6: 游戏存档序列化往返一致性
    'Property 6: for any valid GameSave, exportToJSON then importFromJSON produces equivalent state',
    async () => {
      await fc.assert(
        fc.asyncProperty(gameSaveArb, async (gameSave) => {
          // Use a unique DB per iteration to avoid cross-test contamination
          const storage = makeStorage()

          // Seed the storage with the generated save data
          await storage.saveGameState(gameSave.worldState)
          if (gameSave.events.length > 0) {
            await storage.saveEvents(gameSave.events)
          }

          // Export to JSON
          const json = await storage.exportToJSON()

          // Verify it's valid JSON
          const parsed = JSON.parse(json) as GameSave
          expect(parsed.version).toBe('1.0.0')

          // Import into a fresh storage
          const storage2 = makeStorage()
          await storage2.importFromJSON(json)

          // Verify world state round-trips correctly
          const loadedState = await storage2.loadGameState()
          expect(loadedState).toEqual(gameSave.worldState)

          // Verify events round-trip correctly
          const loadedEvents = await storage2.loadEvents()
          const originalIds = gameSave.events.map((e) => e.id).sort()
          const loadedIds = loadedEvents.map((e) => e.id).sort()
          expect(loadedIds).toEqual(originalIds)

          storage.close()
          storage2.close()
        }),
        { numRuns: 100 },
      )
    },
  )
})
