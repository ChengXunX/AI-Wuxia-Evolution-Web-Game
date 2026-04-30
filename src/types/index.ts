// Core TypeScript type definitions for AI Wuxia World

// ─── AI Configuration ────────────────────────────────────────────────────────

/** AI interface configuration */
export interface AIConfig {
  apiUrl: string // Base URL, e.g. https://api.openai.com/v1
  apiKey: string // Encrypted at rest, decrypted in memory
  modelName: string // e.g. gpt-4o
}

// ─── Faction ─────────────────────────────────────────────────────────────────

/** A martial arts faction / sect in the wuxia world */
export interface Faction {
  id: string
  name: string // Faction name
  philosophy: string // Faction philosophy / doctrine
  region: string // Geographic region
  prestige: number // Prestige value 0-100
  status: 'thriving' | 'normal' | 'declining' | 'dissolved'
  memberIds: string[] // Member NPC ID list
  leaderNpcId: string | null // Leader NPC ID
  foundedMonth: number // Game month when founded
  dissolvedMonth: number | null // Game month when dissolved
}

// ─── NPC ─────────────────────────────────────────────────────────────────────

/** NPC inner psychological state */
export interface NPCInnerState {
  goal: string // Current objective
  emotion: string // Emotional disposition
  attitudes: Record<string, string> // npcId -> attitude description
}

/** A non-player character in the wuxia world */
export interface NPC {
  id: string
  name: string
  factionId: string | null // null means wandering cultivator (散修)
  martialLevel: number // Martial arts level 1-10
  traits: string[] // Personality traits, at least 3
  innerState: NPCInnerState
  relationships: Record<string, number> // npcId -> relationship value -100~100
  status: 'alive' | 'deceased'
  diedMonth: number | null
  eventHistory: string[] // Participated event ID list
}

// ─── Events ──────────────────────────────────────────────────────────────────

/** A game event in the wuxia world */
export interface GameEvent {
  id: string
  month: number // Game month when it occurred
  title: string
  description: string // Full AI-generated narrative
  type: 'faction_conflict' | 'hero_rise' | 'martial_tournament' | 'natural_disaster' | 'other'
  involvedNpcIds: string[]
  involvedFactionIds: string[]
  prestigeChanges: Record<string, number> // factionId -> prestige change amount
  isPlayerIntervention: boolean // Whether triggered by player intervention
}

// ─── Player Intervention ─────────────────────────────────────────────────────

/** A player intervention record */
export interface PlayerIntervention {
  id: string
  month: number
  type: 'npc_command' | 'event_intervention'
  targetNpcId: string | null
  content: string
  appliedMonth: number
}

// ─── World State ─────────────────────────────────────────────────────────────

/** World state snapshot */
export interface WorldState {
  currentMonth: number // Total game months elapsed (starting from 1)
  factions: Record<string, Faction>
  npcs: Record<string, NPC>
  interventionsThisMonth: number // Interventions used this month
  speed: 'slow' | 'medium' | 'fast'
  isPaused: boolean
  version: string // Save version string
}

// ─── Game Save ───────────────────────────────────────────────────────────────

/** Complete game save (for import/export) */
export interface GameSave {
  worldState: WorldState
  events: GameEvent[]
  interventions: PlayerIntervention[]
  exportedAt: string // ISO timestamp
  version: string
}

// ─── AI Engine Types ─────────────────────────────────────────────────────────

/** Initial world data returned by AI */
export interface InitialWorldData {
  factions: Faction[]
  npcs: NPC[]
}

/** Context passed to AI for monthly evolution */
export interface WorldContext {
  currentMonth: number
  factions: Faction[]
  npcs: NPC[]
  recentEvents: GameEvent[] // Last 12 months of events
  pendingIntervention?: PlayerIntervention
}

// ─── Config Manager Types ────────────────────────────────────────────────────

/** Result of an API connection test */
export interface TestResult {
  success: boolean
  error?: string
}
