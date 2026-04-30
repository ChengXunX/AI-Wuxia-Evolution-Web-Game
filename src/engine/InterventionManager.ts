// InterventionManager: Manages player interventions in the wuxia world
// Implements Tasks 7.1 – 7.4

import type { PlayerIntervention } from '../types'

/** Maximum interventions allowed per game month */
const MAX_INTERVENTIONS_PER_MONTH = 2

/** Maximum character length for commands and prompts */
const MAX_CONTENT_LENGTH = 200

/**
 * Minimal interface for the GameStore dependency.
 * InterventionManager only needs access to interventions, worldState,
 * and the addIntervention action.
 */
export interface InterventionManagerStore {
  interventions: PlayerIntervention[]
  worldState: {
    currentMonth: number
    interventionsThisMonth: number
  } | null
  addIntervention(intervention: PlayerIntervention): void
}

/**
 * InterventionManager handles all player intervention logic:
 * - Counting remaining interventions for a given month
 * - Sending NPC commands (with validation)
 * - Submitting event interventions (with validation)
 * - Retrieving the full intervention history
 */
export class InterventionManager {
  private store: InterventionManagerStore
  private idCounter = 0

  constructor(store: InterventionManagerStore) {
    this.store = store
  }

  // ── Task 7.1: getRemainingInterventions ────────────────────────────────────

  /**
   * Returns the number of remaining interventions for the given month.
   * Counts interventions already used in that month from the store.
   * Result is always ≥ 0.
   */
  getRemainingInterventions(month: number): number {
    const usedThisMonth = this.store.interventions.filter(
      (intervention) => intervention.month === month
    ).length
    return Math.max(0, MAX_INTERVENTIONS_PER_MONTH - usedThisMonth)
  }

  // ── Task 7.2: sendNPCCommand ───────────────────────────────────────────────

  /**
   * Sends a secret command to a specific NPC.
   * - Returns false if command exceeds 200 characters
   * - Returns false if no remaining interventions this month
   * - Records the intervention in the store and returns true on success
   */
  sendNPCCommand(npcId: string, command: string): boolean {
    if (command.length > MAX_CONTENT_LENGTH) {
      return false
    }

    const currentMonth = this.store.worldState?.currentMonth ?? 1
    if (this.getRemainingInterventions(currentMonth) <= 0) {
      return false
    }

    const intervention: PlayerIntervention = {
      id: this._generateId(),
      month: currentMonth,
      type: 'npc_command',
      targetNpcId: npcId,
      content: command,
      appliedMonth: currentMonth + 1,
    }

    this.store.addIntervention(intervention)
    return true
  }

  // ── Task 7.3: submitEventIntervention ──────────────────────────────────────

  /**
   * Submits an event intervention prompt.
   * - Returns false if prompt exceeds 200 characters
   * - Returns false if no remaining interventions this month
   * - Records the intervention in the store and returns true on success
   */
  submitEventIntervention(prompt: string): boolean {
    if (prompt.length > MAX_CONTENT_LENGTH) {
      return false
    }

    const currentMonth = this.store.worldState?.currentMonth ?? 1
    if (this.getRemainingInterventions(currentMonth) <= 0) {
      return false
    }

    const intervention: PlayerIntervention = {
      id: this._generateId(),
      month: currentMonth,
      type: 'event_intervention',
      targetNpcId: null,
      content: prompt,
      appliedMonth: currentMonth + 1,
    }

    this.store.addIntervention(intervention)
    return true
  }

  // ── Task 7.4: getInterventionHistory ──────────────────────────────────────

  /**
   * Returns the complete intervention history from the store.
   */
  getInterventionHistory(): PlayerIntervention[] {
    return this.store.interventions
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  /**
   * Generates a unique ID for an intervention.
   * Uses crypto.randomUUID() when available, falls back to a counter.
   */
  private _generateId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID()
    }
    return `intervention-${++this.idCounter}-${Date.now()}`
  }
}
