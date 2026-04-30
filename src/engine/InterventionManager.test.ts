// InterventionManager tests: Unit tests (Task 7.5) + Property tests (Task 7.6)
// Feature: ai-wuxia-world

import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as fc from 'fast-check'
import { InterventionManager } from './InterventionManager'
import type { PlayerIntervention } from '../types'
import type { InterventionManagerStore } from './InterventionManager'

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Creates a mock GameStore for InterventionManager.
 * The addIntervention mock actually pushes to the interventions array,
 * mirroring the real store behaviour.
 */
function makeMockStore(
  currentMonth = 1,
  initialInterventions: PlayerIntervention[] = []
): InterventionManagerStore {
  const interventions: PlayerIntervention[] = [...initialInterventions]

  const store: InterventionManagerStore = {
    interventions,
    worldState: { currentMonth, interventionsThisMonth: initialInterventions.length },
    addIntervention: vi.fn((intervention: PlayerIntervention) => {
      interventions.push(intervention)
    }),
  }

  return store
}

function makeIntervention(overrides: Partial<PlayerIntervention> = {}): PlayerIntervention {
  return {
    id: 'intervention-1',
    month: 1,
    type: 'npc_command',
    targetNpcId: 'npc-1',
    content: '秘密指令',
    appliedMonth: 1,
    ...overrides,
  }
}

// ─── Task 7.5: Unit Tests ─────────────────────────────────────────────────────

describe('InterventionManager – Unit Tests (Task 7.5)', () => {
  // ── getRemainingInterventions ──────────────────────────────────────────────

  describe('getRemainingInterventions', () => {
    it('returns 2 when no interventions have been used this month', () => {
      const store = makeMockStore(1, [])
      const manager = new InterventionManager(store)
      expect(manager.getRemainingInterventions(1)).toBe(2)
    })

    it('returns 1 when one intervention has been used this month', () => {
      const store = makeMockStore(1, [makeIntervention({ month: 1 })])
      const manager = new InterventionManager(store)
      expect(manager.getRemainingInterventions(1)).toBe(1)
    })

    it('returns 0 when two interventions have been used this month', () => {
      const store = makeMockStore(1, [
        makeIntervention({ id: 'i-1', month: 1 }),
        makeIntervention({ id: 'i-2', month: 1 }),
      ])
      const manager = new InterventionManager(store)
      expect(manager.getRemainingInterventions(1)).toBe(0)
    })

    it('returns 0 (not negative) when more than 2 interventions exist for the month', () => {
      const store = makeMockStore(1, [
        makeIntervention({ id: 'i-1', month: 1 }),
        makeIntervention({ id: 'i-2', month: 1 }),
        makeIntervention({ id: 'i-3', month: 1 }),
      ])
      const manager = new InterventionManager(store)
      expect(manager.getRemainingInterventions(1)).toBe(0)
    })

    it('only counts interventions for the specified month', () => {
      // Month 2 has 2 interventions, month 3 has none
      const store = makeMockStore(3, [
        makeIntervention({ id: 'i-1', month: 2 }),
        makeIntervention({ id: 'i-2', month: 2 }),
      ])
      const manager = new InterventionManager(store)
      expect(manager.getRemainingInterventions(3)).toBe(2)
      expect(manager.getRemainingInterventions(2)).toBe(0)
    })
  })

  // ── sendNPCCommand ─────────────────────────────────────────────────────────

  describe('sendNPCCommand', () => {
    it('returns false when command exceeds 200 characters', () => {
      const store = makeMockStore(1, [])
      const manager = new InterventionManager(store)
      const longCommand = 'a'.repeat(201)
      expect(manager.sendNPCCommand('npc-1', longCommand)).toBe(false)
    })

    it('does not record intervention when command exceeds 200 characters', () => {
      const store = makeMockStore(1, [])
      const manager = new InterventionManager(store)
      const longCommand = 'a'.repeat(201)
      manager.sendNPCCommand('npc-1', longCommand)
      expect(store.addIntervention).not.toHaveBeenCalled()
    })

    it('returns false when interventions are exhausted for the month', () => {
      const store = makeMockStore(1, [
        makeIntervention({ id: 'i-1', month: 1 }),
        makeIntervention({ id: 'i-2', month: 1 }),
      ])
      const manager = new InterventionManager(store)
      expect(manager.sendNPCCommand('npc-1', '有效指令')).toBe(false)
    })

    it('does not record intervention when interventions are exhausted', () => {
      const store = makeMockStore(1, [
        makeIntervention({ id: 'i-1', month: 1 }),
        makeIntervention({ id: 'i-2', month: 1 }),
      ])
      const manager = new InterventionManager(store)
      manager.sendNPCCommand('npc-1', '有效指令')
      // addIntervention should not have been called (only 2 pre-existing)
      expect(store.addIntervention).not.toHaveBeenCalled()
    })

    it('returns true and records intervention on success', () => {
      const store = makeMockStore(1, [])
      const manager = new InterventionManager(store)
      const result = manager.sendNPCCommand('npc-1', '秘密指令')
      expect(result).toBe(true)
      expect(store.addIntervention).toHaveBeenCalledTimes(1)
    })

    it('records intervention with correct type and targetNpcId', () => {
      const store = makeMockStore(1, [])
      const manager = new InterventionManager(store)
      manager.sendNPCCommand('npc-42', '去找掌门')
      const recorded = store.interventions[0]
      expect(recorded.type).toBe('npc_command')
      expect(recorded.targetNpcId).toBe('npc-42')
      expect(recorded.content).toBe('去找掌门')
    })

    it('records intervention with the current month from worldState', () => {
      const store = makeMockStore(5, [])
      const manager = new InterventionManager(store)
      manager.sendNPCCommand('npc-1', '指令')
      expect(store.interventions[0].month).toBe(5)
    })

    it('accepts a command of exactly 200 characters', () => {
      const store = makeMockStore(1, [])
      const manager = new InterventionManager(store)
      const exactCommand = 'a'.repeat(200)
      expect(manager.sendNPCCommand('npc-1', exactCommand)).toBe(true)
    })

    it('decrements remaining interventions after success', () => {
      const store = makeMockStore(1, [])
      const manager = new InterventionManager(store)
      manager.sendNPCCommand('npc-1', '第一条指令')
      expect(manager.getRemainingInterventions(1)).toBe(1)
    })
  })

  // ── submitEventIntervention ────────────────────────────────────────────────

  describe('submitEventIntervention', () => {
    it('returns false when prompt exceeds 200 characters', () => {
      const store = makeMockStore(1, [])
      const manager = new InterventionManager(store)
      const longPrompt = 'b'.repeat(201)
      expect(manager.submitEventIntervention(longPrompt)).toBe(false)
    })

    it('does not record intervention when prompt exceeds 200 characters', () => {
      const store = makeMockStore(1, [])
      const manager = new InterventionManager(store)
      manager.submitEventIntervention('b'.repeat(201))
      expect(store.addIntervention).not.toHaveBeenCalled()
    })

    it('returns false when interventions are exhausted for the month', () => {
      const store = makeMockStore(1, [
        makeIntervention({ id: 'i-1', month: 1 }),
        makeIntervention({ id: 'i-2', month: 1 }),
      ])
      const manager = new InterventionManager(store)
      expect(manager.submitEventIntervention('干预提示')).toBe(false)
    })

    it('does not record intervention when interventions are exhausted', () => {
      const store = makeMockStore(1, [
        makeIntervention({ id: 'i-1', month: 1 }),
        makeIntervention({ id: 'i-2', month: 1 }),
      ])
      const manager = new InterventionManager(store)
      manager.submitEventIntervention('干预提示')
      expect(store.addIntervention).not.toHaveBeenCalled()
    })

    it('returns true and records intervention on success', () => {
      const store = makeMockStore(1, [])
      const manager = new InterventionManager(store)
      const result = manager.submitEventIntervention('让武林大会提前举行')
      expect(result).toBe(true)
      expect(store.addIntervention).toHaveBeenCalledTimes(1)
    })

    it('records intervention with correct type and null targetNpcId', () => {
      const store = makeMockStore(1, [])
      const manager = new InterventionManager(store)
      manager.submitEventIntervention('让武林大会提前举行')
      const recorded = store.interventions[0]
      expect(recorded.type).toBe('event_intervention')
      expect(recorded.targetNpcId).toBeNull()
      expect(recorded.content).toBe('让武林大会提前举行')
    })

    it('records intervention with the current month from worldState', () => {
      const store = makeMockStore(7, [])
      const manager = new InterventionManager(store)
      manager.submitEventIntervention('干预提示')
      expect(store.interventions[0].month).toBe(7)
    })

    it('accepts a prompt of exactly 200 characters', () => {
      const store = makeMockStore(1, [])
      const manager = new InterventionManager(store)
      const exactPrompt = 'c'.repeat(200)
      expect(manager.submitEventIntervention(exactPrompt)).toBe(true)
    })

    it('decrements remaining interventions after success', () => {
      const store = makeMockStore(1, [])
      const manager = new InterventionManager(store)
      manager.submitEventIntervention('干预提示')
      expect(manager.getRemainingInterventions(1)).toBe(1)
    })
  })

  // ── Monthly reset: interventions from previous month don't count ──────────

  describe('monthly reset behaviour', () => {
    it('interventions from a previous month do not count against the current month', () => {
      // Month 1 has 2 interventions already used
      const store = makeMockStore(2, [
        makeIntervention({ id: 'i-1', month: 1 }),
        makeIntervention({ id: 'i-2', month: 1 }),
      ])
      const manager = new InterventionManager(store)

      // Current month is 2 – should still have 2 remaining
      expect(manager.getRemainingInterventions(2)).toBe(2)
    })

    it('can use both interventions in a new month even if previous month was exhausted', () => {
      const store = makeMockStore(2, [
        makeIntervention({ id: 'i-1', month: 1 }),
        makeIntervention({ id: 'i-2', month: 1 }),
      ])
      const manager = new InterventionManager(store)

      expect(manager.sendNPCCommand('npc-1', '新月指令一')).toBe(true)
      expect(manager.sendNPCCommand('npc-2', '新月指令二')).toBe(true)
      // Third attempt in same month should fail
      expect(manager.sendNPCCommand('npc-3', '新月指令三')).toBe(false)
    })

    it('mixed NPC commands and event interventions both count toward the monthly limit', () => {
      const store = makeMockStore(1, [])
      const manager = new InterventionManager(store)

      expect(manager.sendNPCCommand('npc-1', '指令')).toBe(true)
      expect(manager.submitEventIntervention('干预')).toBe(true)
      // Both slots used – third attempt should fail
      expect(manager.sendNPCCommand('npc-2', '再一条指令')).toBe(false)
    })
  })

  // ── getInterventionHistory ─────────────────────────────────────────────────

  describe('getInterventionHistory', () => {
    it('returns empty array when no interventions exist', () => {
      const store = makeMockStore(1, [])
      const manager = new InterventionManager(store)
      expect(manager.getInterventionHistory()).toEqual([])
    })

    it('returns all interventions from the store', () => {
      const interventions = [
        makeIntervention({ id: 'i-1', month: 1 }),
        makeIntervention({ id: 'i-2', month: 2, type: 'event_intervention', targetNpcId: null }),
      ]
      const store = makeMockStore(3, interventions)
      const manager = new InterventionManager(store)
      const history = manager.getInterventionHistory()
      expect(history).toHaveLength(2)
      expect(history[0].id).toBe('i-1')
      expect(history[1].id).toBe('i-2')
    })

    it('reflects newly added interventions', () => {
      const store = makeMockStore(1, [])
      const manager = new InterventionManager(store)
      manager.sendNPCCommand('npc-1', '指令')
      expect(manager.getInterventionHistory()).toHaveLength(1)
    })
  })
})

// ─── Task 7.6: Property 4 – 每月干预次数上限不变式 ────────────────────────────

describe('Property 4: 每月干预次数上限不变式 (Task 7.6)', () => {
  // Feature: ai-wuxia-world, Property 4: 每月干预次数上限不变式
  // Validates: Requirements 6.5

  /**
   * Represents a single intervention action in a generated sequence.
   */
  type InterventionAction =
    | { kind: 'npc_command'; npcId: string; command: string }
    | { kind: 'event_intervention'; prompt: string }

  /** Arbitrary for a valid NPC command (≤ 200 chars) */
  const validCommandArb = fc.string({ minLength: 0, maxLength: 200 })

  /** Arbitrary for a valid event prompt (≤ 200 chars) */
  const validPromptArb = fc.string({ minLength: 0, maxLength: 200 })

  /** Arbitrary for an NPC ID */
  const npcIdArb = fc.uuid()

  /** Arbitrary for a single intervention action */
  const interventionActionArb: fc.Arbitrary<InterventionAction> = fc.oneof(
    fc.record({ kind: fc.constant('npc_command' as const), npcId: npcIdArb, command: validCommandArb }),
    fc.record({ kind: fc.constant('event_intervention' as const), prompt: validPromptArb })
  )

  it('getRemainingInterventions is always ≥ 0 after any sequence of interventions', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100 }), // current month
        fc.array(interventionActionArb, { minLength: 0, maxLength: 10 }), // sequence of actions
        (currentMonth, actions) => {
          const store = makeMockStore(currentMonth, [])
          const manager = new InterventionManager(store)

          // Apply all actions in sequence
          for (const action of actions) {
            if (action.kind === 'npc_command') {
              manager.sendNPCCommand(action.npcId, action.command)
            } else {
              manager.submitEventIntervention(action.prompt)
            }
          }

          // Property: remaining interventions must always be ≥ 0
          const remaining = manager.getRemainingInterventions(currentMonth)
          expect(remaining).toBeGreaterThanOrEqual(0)
        }
      ),
      { numRuns: 100 }
    )
  })

  it('monthly count never exceeds 2 after any sequence of interventions', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100 }),
        fc.array(interventionActionArb, { minLength: 0, maxLength: 10 }),
        (currentMonth, actions) => {
          const store = makeMockStore(currentMonth, [])
          const manager = new InterventionManager(store)

          for (const action of actions) {
            if (action.kind === 'npc_command') {
              manager.sendNPCCommand(action.npcId, action.command)
            } else {
              manager.submitEventIntervention(action.prompt)
            }
          }

          // Count interventions recorded for this month
          const usedThisMonth = store.interventions.filter(
            (i) => i.month === currentMonth
          ).length

          // Property: monthly count must never exceed 2
          expect(usedThisMonth).toBeLessThanOrEqual(2)
        }
      ),
      { numRuns: 100 }
    )
  })

  it('interventions from previous months do not affect current month limit', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 100 }), // current month (at least 2 so there's a previous month)
        fc.array(interventionActionArb, { minLength: 0, maxLength: 10 }),
        (currentMonth, actions) => {
          // Pre-populate with 2 interventions from the previous month
          const previousMonth = currentMonth - 1
          const previousInterventions: PlayerIntervention[] = [
            makeIntervention({ id: 'prev-1', month: previousMonth }),
            makeIntervention({ id: 'prev-2', month: previousMonth }),
          ]

          const store = makeMockStore(currentMonth, previousInterventions)
          const manager = new InterventionManager(store)

          // Apply actions for the current month
          for (const action of actions) {
            if (action.kind === 'npc_command') {
              manager.sendNPCCommand(action.npcId, action.command)
            } else {
              manager.submitEventIntervention(action.prompt)
            }
          }

          // Count interventions for current month only
          const usedThisMonth = store.interventions.filter(
            (i) => i.month === currentMonth
          ).length

          // Property: current month count must never exceed 2
          expect(usedThisMonth).toBeLessThanOrEqual(2)
        }
      ),
      { numRuns: 100 }
    )
  })

  it('remaining interventions plus used interventions always equals 2 for current month', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100 }),
        fc.array(interventionActionArb, { minLength: 0, maxLength: 10 }),
        (currentMonth, actions) => {
          const store = makeMockStore(currentMonth, [])
          const manager = new InterventionManager(store)

          for (const action of actions) {
            if (action.kind === 'npc_command') {
              manager.sendNPCCommand(action.npcId, action.command)
            } else {
              manager.submitEventIntervention(action.prompt)
            }
          }

          const usedThisMonth = store.interventions.filter(
            (i) => i.month === currentMonth
          ).length
          const remaining = manager.getRemainingInterventions(currentMonth)

          // Property: used + remaining = 2 (since used is capped at 2)
          expect(usedThisMonth + remaining).toBe(2)
        }
      ),
      { numRuns: 100 }
    )
  })
})
