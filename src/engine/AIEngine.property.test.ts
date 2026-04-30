// Property-based tests for AIEngine (Task 5.10)
// Feature: ai-wuxia-world, Property 8: 事件上下文历史窗口完整性

import { describe, it, expect } from 'vitest'
import * as fc from 'fast-check'
import { buildContextEvents } from './AIEngine'
import type { GameEvent } from '../types'

// ─── Arbitraries ──────────────────────────────────────────────────────────────

/** Generate a valid game event with a given month */
const gameEventArb = (month: number): fc.Arbitrary<GameEvent> =>
  fc.record({
    id: fc.uuid(),
    month: fc.constant(month),
    title: fc.string({ minLength: 1, maxLength: 20 }),
    description: fc.string({ minLength: 0, maxLength: 50 }),
    type: fc.constantFrom(
      'faction_conflict',
      'hero_rise',
      'martial_tournament',
      'natural_disaster',
      'other'
    ) as fc.Arbitrary<GameEvent['type']>,
    involvedNpcIds: fc.array(fc.uuid(), { maxLength: 3 }),
    involvedFactionIds: fc.array(fc.uuid(), { maxLength: 3 }),
    prestigeChanges: fc.dictionary(fc.uuid(), fc.integer({ min: -50, max: 50 })),
    isPlayerIntervention: fc.boolean(),
  })

/** Generate an array of events with months spread across a range */
const eventsWithMonthsArb = (currentMonth: number): fc.Arbitrary<GameEvent[]> => {
  // Generate events with months from 1 to currentMonth
  const maxMonth = Math.max(currentMonth, 1)
  return fc.array(
    fc.integer({ min: 1, max: maxMonth }).chain((month) => gameEventArb(month)),
    { minLength: 0, maxLength: 50 }
  )
}

// ─── Property 8: 事件上下文历史窗口完整性 ─────────────────────────────────────

describe('Property 8: 事件上下文历史窗口完整性', () => {
  // Feature: ai-wuxia-world, Property 8: 事件上下文历史窗口完整性

  it('context events only contain events from the last 12 months', () => {
    fc.assert(
      fc.property(
        // Generate currentMonth between 1 and 120 (10 years)
        fc.integer({ min: 1, max: 120 }),
        (currentMonth) => {
          // Generate events with months spread across history
          const allEvents: GameEvent[] = []
          // Add some old events (outside window)
          for (let m = 1; m <= Math.max(1, currentMonth - 12); m += 3) {
            allEvents.push({
              id: `old-${m}`,
              month: m,
              title: `Old event month ${m}`,
              description: '',
              type: 'other',
              involvedNpcIds: [],
              involvedFactionIds: [],
              prestigeChanges: {},
              isPlayerIntervention: false,
            })
          }
          // Add some recent events (inside window)
          for (let m = currentMonth - 11; m <= currentMonth; m++) {
            if (m > 0) {
              allEvents.push({
                id: `recent-${m}`,
                month: m,
                title: `Recent event month ${m}`,
                description: '',
                type: 'other',
                involvedNpcIds: [],
                involvedFactionIds: [],
                prestigeChanges: {},
                isPlayerIntervention: false,
              })
            }
          }

          const contextEvents = buildContextEvents(allEvents, currentMonth)

          // Property: all events in context must have month > currentMonth - 12
          const windowStart = currentMonth - 12
          for (const event of contextEvents) {
            expect(event.month).toBeGreaterThan(windowStart)
          }
        }
      ),
      { numRuns: 100 }
    )
  })

  it('no events outside the 12-month window appear in context', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 13, max: 120 }),
        (currentMonth) => {
          // Create events: some inside window, some outside
          const insideWindow: GameEvent[] = Array.from({ length: 5 }, (_, i) => ({
            id: `inside-${i}`,
            month: currentMonth - i, // months: currentMonth, currentMonth-1, ..., currentMonth-4
            title: `Inside ${i}`,
            description: '',
            type: 'other' as const,
            involvedNpcIds: [],
            involvedFactionIds: [],
            prestigeChanges: {},
            isPlayerIntervention: false,
          }))

          const outsideWindow: GameEvent[] = Array.from({ length: 5 }, (_, i) => ({
            id: `outside-${i}`,
            month: currentMonth - 12 - i, // months: currentMonth-12, currentMonth-13, ...
            title: `Outside ${i}`,
            description: '',
            type: 'other' as const,
            involvedNpcIds: [],
            involvedFactionIds: [],
            prestigeChanges: {},
            isPlayerIntervention: false,
          }))

          const allEvents = [...insideWindow, ...outsideWindow]
          const contextEvents = buildContextEvents(allEvents, currentMonth)

          // None of the outside-window events should appear
          const contextIds = new Set(contextEvents.map((e) => e.id))
          for (const outside of outsideWindow) {
            expect(contextIds.has(outside.id)).toBe(false)
          }
        }
      ),
      { numRuns: 100 }
    )
  })

  it('all events within the 12-month window are included in context', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 13, max: 120 }),
        (currentMonth) => {
          // Create events strictly inside the window (month > currentMonth - 12)
          const insideWindow: GameEvent[] = Array.from({ length: 11 }, (_, i) => ({
            id: `inside-${i}`,
            month: currentMonth - i, // months: currentMonth down to currentMonth-10
            title: `Inside ${i}`,
            description: '',
            type: 'other' as const,
            involvedNpcIds: [],
            involvedFactionIds: [],
            prestigeChanges: {},
            isPlayerIntervention: false,
          }))

          const contextEvents = buildContextEvents(insideWindow, currentMonth)

          // All inside-window events should be included
          expect(contextEvents).toHaveLength(insideWindow.length)
        }
      ),
      { numRuns: 100 }
    )
  })

  it('property holds for arbitrary event histories generated by fast-check', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 120 }),
        fc.array(
          fc.integer({ min: 1, max: 120 }).chain((month) => gameEventArb(month)),
          { minLength: 0, maxLength: 50 }
        ),
        (currentMonth, events) => {
          const contextEvents = buildContextEvents(events, currentMonth)
          const windowStart = currentMonth - 12

          // Every event in context must be within the window
          for (const event of contextEvents) {
            if (event.month <= windowStart) {
              return false
            }
          }
          return true
        }
      ),
      { numRuns: 100 }
    )
  })
})
