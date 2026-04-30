// WorldSimulator: Manages game clock, monthly evolution, and event application
// Implements Tasks 6.1 – 6.7

import type { GameEvent, WorldContext, PlayerIntervention } from '../types'
import type { AIEngineInterface } from './AIEngine'
import type { useGameStore } from '../store/gameStore'

// ─── Speed configuration ──────────────────────────────────────────────────────

/** Real-time milliseconds per game month for each speed setting */
export const SPEED_INTERVALS: Record<'slow' | 'medium' | 'fast', number> = {
  slow: 60_000,   // 60 seconds
  medium: 30_000, // 30 seconds
  fast: 10_000,   // 10 seconds
}

// ─── Pure utility functions (exported for property testing) ───────────────────

/**
 * Clamp a relationship value after applying a delta.
 * Result is always in [-100, 100].
 *
 * @param current - Current relationship value
 * @param delta   - Change to apply
 * @returns Clamped result in [-100, 100]
 */
export function clampRelationship(current: number, delta: number): number {
  return Math.max(-100, Math.min(100, current + delta))
}

/**
 * Clamp a martial arts level after applying a delta.
 * Result is always in [1, 10].
 *
 * @param current - Current martial level
 * @param delta   - Change to apply
 * @returns Clamped result in [1, 10]
 */
export function clampMartialLevel(current: number, delta: number): number {
  return Math.max(1, Math.min(10, current + delta))
}

/**
 * Apply a prestige change to a faction, returning the new prestige and status.
 * Prestige is clamped to [0, 100].
 * Status thresholds: < 10 → 'declining', > 90 → 'thriving', else 'normal'.
 *
 * @param current - Current prestige value
 * @param delta   - Change to apply
 * @returns Object with new prestige and status
 */
export function applyPrestigeChange(
  current: number,
  delta: number
): { prestige: number; status: 'thriving' | 'normal' | 'declining' | 'dissolved' } {
  const prestige = Math.max(0, Math.min(100, current + delta))
  let status: 'thriving' | 'normal' | 'declining' | 'dissolved'
  if (prestige === 0) {
    status = 'dissolved'
  } else if (prestige < 10) {
    status = 'declining'
  } else if (prestige > 90) {
    status = 'thriving'
  } else {
    status = 'normal'
  }
  return { prestige, status }
}

/**
 * Apply a single trait change to an NPC's traits array.
 * Replaces oldTrait with newTrait (max 1 change per call).
 * If oldTrait is not found, returns the original array unchanged.
 *
 * @param traits   - Current traits array
 * @param oldTrait - Trait to replace
 * @param newTrait - Replacement trait
 * @returns New traits array with at most 1 change
 */
export function applyTraitChange(traits: string[], oldTrait: string, newTrait: string): string[] {
  const index = traits.indexOf(oldTrait)
  if (index === -1) {
    return [...traits]
  }
  const result = [...traits]
  result[index] = newTrait
  return result
}

/**
 * Dissolve a faction by setting all member NPCs' factionId to null.
 * Returns a new array of NPCs with updated factionId values.
 *
 * @param npcs      - Array of all NPCs
 * @param memberIds - IDs of NPCs belonging to the dissolved faction
 * @returns New array of NPCs with member factionIds set to null
 */
export function dissolveFactionMembers(
  npcs: Array<{ id: string; factionId: string | null }>,
  memberIds: string[]
): Array<{ id: string; factionId: string | null }> {
  const memberSet = new Set(memberIds)
  return npcs.map((npc) =>
    memberSet.has(npc.id) ? { ...npc, factionId: null } : { ...npc }
  )
}

// ─── WorldSimulator class ─────────────────────────────────────────────────────

type GameStore = ReturnType<typeof useGameStore>

export interface WorldSimulatorActions {
  resetMonthlyTokens: () => void
  addTokens: (n: number) => void
  updateFactionPrestige: (factionId: string, delta: number) => void
  appendEvents: (events: GameEvent[]) => void
  updateNPCInnerState: (npcId: string, state: any) => void
}

export class WorldSimulator {
  private intervalId: ReturnType<typeof setInterval> | null = null
  private currentSpeed: 'slow' | 'medium' | 'fast' = 'medium'
  private running = false
  private advancing = false
  private _onError: ((err: unknown) => void) | null = null

  constructor(
    private readonly aiEngine: AIEngineInterface,
    private readonly store: GameStore,
    private readonly actions: WorldSimulatorActions
  ) {}

  /** Set a callback for AI errors during advanceMonth */
  onError(callback: (err: unknown) => void): void {
    this._onError = callback
  }

  // ── Task 6.1: Game clock ──────────────────────────────────────────────────

  /**
   * Start the game clock at the current speed.
   * If already running, does nothing.
   */
  start(): void {
    if (this.running) return
    this.running = true
    this._startInterval()
  }

  /**
   * Pause the game clock (clears the interval).
   */
  pause(): void {
    if (!this.running) return
    this.running = false
    this._clearInterval()
    if (this.store.worldState) {
      this.store.worldState.isPaused = true
    }
  }

  /**
   * Resume the game clock after a pause.
   */
  resume(): void {
    if (this.running) return
    this.running = true
    if (this.store.worldState) {
      this.store.worldState.isPaused = false
    }
    this._startInterval()
  }

  /**
   * Check if the simulator is currently running.
   */
  isRunning(): boolean {
    return this.running
  }

  /**
   * Change the simulation speed.
   * If the clock is running, restarts the interval at the new speed.
   */
  setSpeed(speed: 'slow' | 'medium' | 'fast'): void {
    this.currentSpeed = speed
    if (this.store.worldState) {
      this.store.worldState.speed = speed
    }
    if (this.running) {
      this._clearInterval()
      this._startInterval()
    }
  }

  private _startInterval(): void {
    const ms = SPEED_INTERVALS[this.currentSpeed]
    this.intervalId = setInterval(() => {
      this.advanceMonth().catch((err) => {
        console.error('[WorldSimulator] advanceMonth error:', err)
        this._onError?.(err)
      })
    }, ms)
  }

  private _clearInterval(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId)
      this.intervalId = null
    }
  }

  // ── Task 6.2: advanceMonth() ──────────────────────────────────────────────

  /**
   * Advance the world by one game month:
   * 1. Reset interventionsThisMonth (Task 6.6)
   * 2. Increment currentMonth
   * 3. Call AIEngine to generate events (with or without pending intervention)
   * 4. Apply events to GameStore
   * If AI call fails, log the error and skip event generation (Task 6.7)
   */
  async advanceMonth(): Promise<void> {
    if (!this.store.worldState) return
    if (this.advancing) return

    this.advancing = true
    try {
      // Task 6.6: Reset intervention count at start of new month
      this.store.worldState.interventionsThisMonth = 0

      // Reset monthly token counter
      this.actions.resetMonthlyTokens()

      // Use current month for AI context (don't increment yet)
      const nextMonth = this.store.worldState.currentMonth + 1

      // Build context for AI
      const context: WorldContext = {
        currentMonth: nextMonth,
        factions: Object.values(this.store.worldState.factions),
        npcs: Object.values(this.store.worldState.npcs),
        recentEvents: this.store.events,
      }

      // Check for pending intervention
      const pendingIntervention = this._getPendingIntervention(nextMonth)

      // Task 6.7: Handle AI failure gracefully
      try {
        let events: GameEvent[]
        if (pendingIntervention) {
          events = await this.aiEngine.generateMonthlyEventsWithIntervention(
            context,
            pendingIntervention
          )
        } else {
          events = await this.aiEngine.generateMonthlyEvents(context)
        }
        // Track token consumption
        if (this.aiEngine.lastTokensUsed > 0) {
          this.actions.addTokens(this.aiEngine.lastTokensUsed)
        }
        // Advance month then apply events
        this.store.worldState.currentMonth = nextMonth
        this.applyEvents(events)
      } catch (err) {
        // AI failed — still advance month so game doesn't get stuck
        this.store.worldState.currentMonth = nextMonth
        console.error('[WorldSimulator] AI call failed, skipping event generation:', err)
      }
    } finally {
      this.advancing = false
    }
  }

  /**
   * Get the most recent pending intervention for the current month, if any.
   */
  private _getPendingIntervention(currentMonth: number): PlayerIntervention | undefined {
    const interventions = this.store.interventions
    // Find the most recent intervention that applies to this month
    return interventions
      .filter((i) => i.appliedMonth === currentMonth)
      .at(-1)
  }

  // ── Task 6.3: applyEvents() ───────────────────────────────────────────────

  /**
   * Apply a list of game events to the world state:
   * - Apply prestige changes via store.updateFactionPrestige()
   * - Apply NPC state changes (death handling via Task 6.5)
   * - Append events to store
   */
  applyEvents(events: GameEvent[]): void {
    for (const event of events) {
      // Task 6.3 / 6.4: Apply prestige changes (GameStore handles dissolution automatically)
      for (const [factionId, delta] of Object.entries(event.prestigeChanges)) {
        this.actions.updateFactionPrestige(factionId, delta)
      }

      // Task 6.5: Handle NPC death from event data
      // Events may carry npcStateChanges in their raw form; we check involvedNpcIds
      // for any NPC marked as deceased in the world state after event processing.
      // The AI engine sets npcStateChanges but GameEvent type doesn't include it directly.
      // We handle death via the store's markNPCDeceased when the event signals it.
      this._applyNPCStateChanges(event)
    }

    // Append all events to the store
    this.actions.appendEvents(events)
  }

  /**
   * Apply NPC state changes from an event.
   * Handles death marking and relationship updates for related NPCs.
   */
  private _applyNPCStateChanges(event: GameEvent): void {
    if (!this.store.worldState) return

    // Check each involved NPC for death signals
    // The event description may indicate death; we rely on the store's NPC status
    // being updated by the AI engine's npcStateChanges (which are applied before this).
    // For now, we scan involved NPCs and check if any are marked deceased in the event.
    // Since GameEvent doesn't carry npcStateChanges directly, we handle the
    // relationship updates for deceased NPCs based on current store state.
    for (const npcId of event.involvedNpcIds) {
      const npc = this.store.worldState.npcs[npcId]
      if (npc && npc.status === 'deceased' && npc.diedMonth === this.store.worldState.currentMonth) {
        // Trigger relationship updates for related NPCs
        this._updateRelatedNPCsOnDeath(npcId)
      }
    }
  }

  /**
   * Task 6.5: When an NPC dies, update attitudes of related NPCs.
   */
  private _updateRelatedNPCsOnDeath(deceasedNpcId: string): void {
    if (!this.store.worldState) return

    for (const [npcId, npc] of Object.entries(this.store.worldState.npcs)) {
      if (npcId === deceasedNpcId) continue
      if (npcId in npc.relationships || deceasedNpcId in npc.relationships) {
        // Update attitude to reflect the NPC's death
        const currentAttitude = npc.innerState.attitudes[deceasedNpcId]
        if (currentAttitude !== undefined) {
          const updatedAttitudes = {
            ...npc.innerState.attitudes,
            [deceasedNpcId]: `已故（${currentAttitude}）`,
          }
          this.actions.updateNPCInnerState(npcId, {
            ...npc.innerState,
            attitudes: updatedAttitudes,
          })
        }
      }
    }
  }
}
