// GameStore: Pinia global state store for AI Wuxia World
// Implements Tasks 4.1 – 4.6

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { WorldState, GameEvent, PlayerIntervention, NPCInnerState, Faction, NPC } from '../types'
import { StorageLayer } from '../storage/StorageLayer'

export const useGameStore = defineStore('game', () => {
  // ── Task 4.1: Reactive state ─────────────────────────────────────────────────

  /** Current world state snapshot */
  const worldState = ref<WorldState | null>(null)

  /** All game events */
  const events = ref<GameEvent[]>([])

  /** All player interventions */
  const interventions = ref<PlayerIntervention[]>([])

  /** Global loading flag */
  const isLoading = ref(false)

  /** Description of current loading operation */
  const loadingMessage = ref('')

  /** Total tokens consumed by AI calls this session */
  const totalTokensUsed = ref(0)

  /** Tokens consumed during the current month */
  const tokensThisMonth = ref(0)

  /** Month selector state: 'latest' = follow newest events, number = specific month */
  const displayMonth = ref<'latest' | number>('latest')

  /** Current game month, extracted for easy reactive access */
  const currentMonth = computed(() => worldState.value?.currentMonth ?? 1)

  function setDisplayMonth(m: 'latest' | number) {
    displayMonth.value = m
  }

  // ── Task 4.2: initializeFromStorage ─────────────────────────────────────────

  /**
   * Loads complete game state from IndexedDB via StorageLayer.
   * Sets isLoading to true during load, false when done.
   */
  async function initializeFromStorage(): Promise<void> {
    const storage = new StorageLayer()
    isLoading.value = true
    loadingMessage.value = '正在从本地存储加载游戏状态…'

    try {
      const [loadedState, loadedEvents, loadedInterventions] = await Promise.all([
        storage.loadGameState(),
        storage.loadEvents(),
        _loadInterventions(storage),
      ])

      if (loadedState !== null) {
        worldState.value = loadedState
      }
      events.value = loadedEvents
      interventions.value = loadedInterventions

      // Restore token count from localStorage
      const savedTokens = localStorage.getItem('wuxia_total_tokens')
      if (savedTokens) {
        totalTokensUsed.value = parseInt(savedTokens, 10) || 0
      }
    } finally {
      isLoading.value = false
      loadingMessage.value = ''
    }
  }

  /**
   * Helper: load interventions from storage.
   * StorageLayer doesn't expose a loadInterventions() method directly,
   * so we export and re-parse the JSON to extract interventions.
   * Falls back to empty array on any error.
   */
  async function _loadInterventions(storage: StorageLayer): Promise<PlayerIntervention[]> {
    try {
      return await storage.loadInterventions()
    } catch {
      return []
    }
  }

  // ── Task 4.3: Faction state update actions ───────────────────────────────────

  /**
   * Updates a faction's prestige by delta, clamping to [0, 100].
   * Automatically updates status based on prestige thresholds.
   * If prestige reaches 0, dissolves the faction.
   */
  function updateFactionPrestige(factionId: string, delta: number): void {
    if (!worldState.value) return
    const faction = worldState.value.factions[factionId]
    if (!faction) return

    const newPrestige = Math.max(0, Math.min(100, faction.prestige + delta))
    faction.prestige = newPrestige

    // Auto-update status based on prestige thresholds
    if (newPrestige < 10) {
      faction.status = 'declining'
    } else if (newPrestige > 90) {
      faction.status = 'thriving'
    } else {
      faction.status = 'normal'
    }

    // Dissolve faction if prestige reaches 0
    if (newPrestige === 0) {
      dissolveFaction(factionId)
    }
  }

  /**
   * Directly sets a faction's status.
   */
  function updateFactionStatus(factionId: string, status: Faction['status']): void {
    if (!worldState.value) return
    const faction = worldState.value.factions[factionId]
    if (!faction) return
    faction.status = status
    _persist()
  }

  /**
   * Dissolves a faction:
   * - Sets faction status to 'dissolved'
   * - Sets faction dissolvedMonth to worldState.currentMonth
   * - Sets all member NPCs' factionId to null
   */
  function dissolveFaction(factionId: string): void {
    if (!worldState.value) return
    const faction = worldState.value.factions[factionId]
    if (!faction) return

    faction.status = 'dissolved'
    faction.dissolvedMonth = worldState.value.currentMonth

    // Set all member NPCs' factionId to null
    for (const npcId of faction.memberIds) {
      const npc = worldState.value.npcs[npcId]
      if (npc) {
        npc.factionId = null
      }
    }
    _persist()
  }

  // ── Task 4.4: NPC state update actions ──────────────────────────────────────

  /**
   * Updates an NPC's inner psychological state.
   */
  function updateNPCInnerState(npcId: string, innerState: NPCInnerState): void {
    if (!worldState.value) return
    const npc = worldState.value.npcs[npcId]
    if (!npc) return
    npc.innerState = innerState
    _persist()
  }

  /**
   * Updates the relationship value between two NPCs by delta,
   * clamping to [-100, 100].
   */
  function updateNPCRelationship(npcId: string, targetNpcId: string, delta: number): void {
    if (!worldState.value) return
    const npc = worldState.value.npcs[npcId]
    if (!npc) return

    const current = npc.relationships[targetNpcId] ?? 0
    npc.relationships[targetNpcId] = Math.max(-100, Math.min(100, current + delta))
    _persist()
  }

  /**
   * Replaces one trait in the NPC's traits array (max 1 change per call).
   */
  function updateNPCTrait(npcId: string, oldTrait: string, newTrait: string): void {
    if (!worldState.value) return
    const npc = worldState.value.npcs[npcId]
    if (!npc) return

    const index = npc.traits.indexOf(oldTrait)
    if (index !== -1) {
      npc.traits[index] = newTrait
      _persist()
    }
  }

  /**
   * Marks an NPC as deceased:
   * - Sets NPC status to 'deceased'
   * - Sets diedMonth to worldState.currentMonth
   */
  function markNPCDeceased(npcId: string): void {
    if (!worldState.value) return
    const npc = worldState.value.npcs[npcId]
    if (!npc) return

    npc.status = 'deceased'
    npc.diedMonth = worldState.value.currentMonth
    _persist()
  }

  // ── Task 4.5: Event append action ────────────────────────────────────────────

  /**
   * Appends new events to the events array.
   * Also adds event IDs to involved NPCs' eventHistory.
   */
  function appendEvents(newEvents: GameEvent[]): void {
    events.value.push(...newEvents)

    if (!worldState.value) return

    for (const event of newEvents) {
      for (const npcId of event.involvedNpcIds) {
        const npc = worldState.value.npcs[npcId]
        if (npc) {
          npc.eventHistory.push(event.id)
        }
      }
    }

    // Persist new events to IndexedDB
    _persistEvents(newEvents)
    // Also persist worldState (eventHistory changed)
    _persist()
  }

  // ── Task 4.6: Intervention management actions ────────────────────────────────

  /**
   * Adds a player intervention:
   * - Adds to interventions array
   * - Increments worldState.interventionsThisMonth
   */
  function addIntervention(intervention: PlayerIntervention): void {
    interventions.value.push(intervention)
    if (worldState.value) {
      worldState.value.interventionsThisMonth++
    }
    _persistIntervention(intervention)
    _persist()
  }

  /**
   * Returns the number of remaining interventions this month.
   * Minimum 0.
   */
  function getRemainingInterventions(): number {
    if (!worldState.value) return 2
    return Math.max(0, 2 - worldState.value.interventionsThisMonth)
  }

  /** Add tokens to the cumulative counter and persist to localStorage */
  function addTokens(n: number): void {
    totalTokensUsed.value += n
    tokensThisMonth.value += n
    try {
      localStorage.setItem('wuxia_total_tokens', String(totalTokensUsed.value))
    } catch {
      // Storage full — ignore
    }
  }

  /** Reset monthly token counter (called at the start of each new month) */
  function resetMonthlyTokens(): void {
    tokensThisMonth.value = 0
  }

  /** Set game speed and persist */
  function setSpeed(speed: 'slow' | 'medium' | 'fast'): void {
    if (worldState.value) {
      worldState.value.speed = speed
      _persist()
    }
  }

  /** Set pause state and persist */
  function setPaused(paused: boolean): void {
    if (worldState.value) {
      worldState.value.isPaused = paused
      _persist()
    }
  }

  // ── Add NPC / Faction actions ────────────────────────────────────────────────

  function addNPC(npc: NPC): void {
    if (!worldState.value) return
    worldState.value.npcs[npc.id] = npc
    if (npc.factionId && worldState.value.factions[npc.factionId]) {
      worldState.value.factions[npc.factionId].memberIds.push(npc.id)
    }
    _persist()
  }

  function addFaction(faction: Faction): void {
    if (!worldState.value) return
    worldState.value.factions[faction.id] = faction
    _persist()
  }

  async function _persist(): Promise<void> {
    if (!worldState.value) return
    try {
      const storage = new StorageLayer()
      await storage.saveGameState(worldState.value)
    } catch {
      // Non-critical
    }
  }

  async function _persistEvents(newEvents: GameEvent[]): Promise<void> {
    if (newEvents.length === 0) return
    try {
      const storage = new StorageLayer()
      await storage.saveEvents(newEvents)
    } catch {
      // Non-critical
    }
  }

  async function _persistIntervention(intervention: PlayerIntervention): Promise<void> {
    try {
      const storage = new StorageLayer()
      await storage.saveIntervention(intervention)
    } catch {
      // Non-critical
    }
  }

  return {
    // State
    worldState,
    events,
    interventions,
    isLoading,
    loadingMessage,
    totalTokensUsed,
    tokensThisMonth,
    displayMonth,
    currentMonth,
    // Actions
    initializeFromStorage,
    updateFactionPrestige,
    updateFactionStatus,
    dissolveFaction,
    updateNPCInnerState,
    updateNPCRelationship,
    updateNPCTrait,
    markNPCDeceased,
    appendEvents,
    addIntervention,
    getRemainingInterventions,
    addTokens,
    resetMonthlyTokens,
    setDisplayMonth,
    setSpeed,
    setPaused,
    addNPC,
    addFaction,
  }
})
