// StorageLayer: IndexedDB-backed persistence for AI Wuxia World
// Implements Tasks 3.1 – 3.8

import type { WorldState, GameEvent, GameSave, PlayerIntervention } from '../types'

// ─── Constants ────────────────────────────────────────────────────────────────

const CURRENT_VERSION = '1.0.0'
const DEFAULT_DB_NAME = 'wuxia_world_db'
const DB_VERSION = 1

// Object store names
const STORE_WORLD_STATE = 'world_state'
const STORE_EVENTS = 'events'
const STORE_INTERVENTIONS = 'interventions'

// ─── Interface ────────────────────────────────────────────────────────────────

export interface StorageLayerInterface {
  saveGameState(state: WorldState): Promise<void>
  loadGameState(): Promise<WorldState | null>
  saveEvents(events: GameEvent[]): Promise<void>
  loadEvents(limit?: number): Promise<GameEvent[]>
  loadInterventions(): Promise<PlayerIntervention[]>
  saveIntervention(intervention: PlayerIntervention): Promise<void>
  exportToJSON(): Promise<string>
  importFromJSON(json: string): Promise<void>
  getStorageUsage(): Promise<{ used: number; quota: number }>
}

// ─── StorageLayer ─────────────────────────────────────────────────────────────

export class StorageLayer implements StorageLayerInterface {
  private dbName: string
  private db: IDBDatabase | null = null
  private debounceTimer: ReturnType<typeof setTimeout> | null = null

  constructor(dbName: string = DEFAULT_DB_NAME) {
    this.dbName = dbName
  }

  // ── Task 3.1: IndexedDB Initialization ──────────────────────────────────────

  private openDB(): Promise<IDBDatabase> {
    if (this.db) {
      return Promise.resolve(this.db)
    }

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, DB_VERSION)

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result

        // world_state store — single record with id 'current'
        if (!db.objectStoreNames.contains(STORE_WORLD_STATE)) {
          db.createObjectStore(STORE_WORLD_STATE, { keyPath: 'id' })
        }

        // events store — keyed by event.id, indexed by month
        if (!db.objectStoreNames.contains(STORE_EVENTS)) {
          const eventsStore = db.createObjectStore(STORE_EVENTS, { keyPath: 'id' })
          eventsStore.createIndex('month', 'month', { unique: false })
        }

        // interventions store — keyed by intervention.id
        if (!db.objectStoreNames.contains(STORE_INTERVENTIONS)) {
          db.createObjectStore(STORE_INTERVENTIONS, { keyPath: 'id' })
        }
      }

      request.onsuccess = (event) => {
        this.db = (event.target as IDBOpenDBRequest).result
        resolve(this.db)
      }

      request.onerror = (event) => {
        reject((event.target as IDBOpenDBRequest).error)
      }
    })
  }

  // ── Task 3.2: saveGameState / loadGameState ──────────────────────────────────

  async saveGameState(state: WorldState): Promise<void> {
    const db = await this.openDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_WORLD_STATE, 'readwrite')
      const store = tx.objectStore(STORE_WORLD_STATE)
      const record = { id: 'current', ...state }
      const request = store.put(record)

      request.onsuccess = () => resolve()
      request.onerror = (event) => reject((event.target as IDBRequest).error)
    })
  }

  async loadGameState(): Promise<WorldState | null> {
    try {
      const db = await this.openDB()
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_WORLD_STATE, 'readonly')
        const store = tx.objectStore(STORE_WORLD_STATE)
        const request = store.get('current')

        request.onsuccess = (event) => {
          const result = (event.target as IDBRequest).result
          if (!result) {
            resolve(null)
            return
          }
          // Remove the synthetic 'id' field we added during save
          const { id: _id, ...state } = result
          resolve(state as WorldState)
        }

        request.onerror = (event) => reject((event.target as IDBRequest).error)
      })
    } catch (err) {
      // Task 3.8: corrupted data detection
      throw { type: 'CORRUPTED_DATA', message: `存档数据损坏：${String(err)}` }
    }
  }

  // ── Task 3.3: saveEvents / loadEvents ────────────────────────────────────────

  async saveEvents(events: GameEvent[]): Promise<void> {
    if (events.length === 0) return
    const db = await this.openDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_EVENTS, 'readwrite')
      const store = tx.objectStore(STORE_EVENTS)

      let pending = events.length
      let hasError = false

      const onError = (event: Event) => {
        if (!hasError) {
          hasError = true
          reject((event.target as IDBRequest).error)
        }
      }

      for (const event of events) {
        const req = store.put(event)
        req.onerror = onError
        req.onsuccess = () => {
          pending--
          if (pending === 0 && !hasError) resolve()
        }
      }

      tx.onerror = onError
    })
  }

  async loadInterventions(): Promise<PlayerIntervention[]> {
    const db = await this.openDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_INTERVENTIONS, 'readonly')
      const store = tx.objectStore(STORE_INTERVENTIONS)
      const request = store.getAll()
      request.onsuccess = (event) => resolve((event.target as IDBRequest).result as PlayerIntervention[])
      request.onerror = (event) => reject((event.target as IDBRequest).error)
    })
  }

  async saveIntervention(intervention: PlayerIntervention): Promise<void> {
    const db = await this.openDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_INTERVENTIONS, 'readwrite')
      const store = tx.objectStore(STORE_INTERVENTIONS)
      const request = store.put(intervention)
      request.onsuccess = () => resolve()
      request.onerror = (event) => reject((event.target as IDBRequest).error)
    })
  }

  async loadEvents(limit?: number): Promise<GameEvent[]> {
    const db = await this.openDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_EVENTS, 'readonly')
      const store = tx.objectStore(STORE_EVENTS)
      const request = store.getAll()

      request.onsuccess = (event) => {
        let events: GameEvent[] = (event.target as IDBRequest).result as GameEvent[]

        // Sort by month descending (most recent first)
        events.sort((a, b) => b.month - a.month)

        if (limit !== undefined && limit > 0) {
          events = events.slice(0, limit)
        }

        resolve(events)
      }

      request.onerror = (event) => reject((event.target as IDBRequest).error)
    })
  }

  // ── Task 3.4: Debounced persistence ──────────────────────────────────────────

  debouncedSave(state: WorldState): void {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer)
    }
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null
      this.saveGameState(state).catch((err) => {
        console.error('[StorageLayer] debouncedSave failed:', err)
      })
    }, 5000)
  }

  // ── Task 3.5: exportToJSON ────────────────────────────────────────────────────

  async exportToJSON(): Promise<string> {
    const db = await this.openDB()

    // Load world state
    const worldStateRaw: WorldState | null = await this.loadGameState()

    // Load all events
    const events: GameEvent[] = await this.loadEvents()

    // Load all interventions
    const interventions: PlayerIntervention[] = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_INTERVENTIONS, 'readonly')
      const store = tx.objectStore(STORE_INTERVENTIONS)
      const request = store.getAll()
      request.onsuccess = (event) => resolve((event.target as IDBRequest).result as PlayerIntervention[])
      request.onerror = (event) => reject((event.target as IDBRequest).error)
    })

    const gameSave: GameSave = {
      worldState: worldStateRaw ?? ({} as WorldState),
      events,
      interventions,
      exportedAt: new Date().toISOString(),
      version: CURRENT_VERSION,
    }

    return JSON.stringify(gameSave, null, 2)
  }

  // ── Task 3.6: importFromJSON ──────────────────────────────────────────────────

  async importFromJSON(json: string): Promise<void> {
    let gameSave: GameSave
    try {
      gameSave = JSON.parse(json) as GameSave
    } catch {
      throw new Error('版本不兼容：JSON 解析失败')
    }

    // Version compatibility check
    if (gameSave.version !== CURRENT_VERSION) {
      throw new Error(`版本不兼容：存档版本 ${gameSave.version} 与当前版本 ${CURRENT_VERSION} 不兼容`)
    }

    // Write world state
    if (gameSave.worldState) {
      await this.saveGameState(gameSave.worldState)
    }

    // Write events
    if (gameSave.events && gameSave.events.length > 0) {
      await this.saveEvents(gameSave.events)
    }

    // Write interventions
    if (gameSave.interventions && gameSave.interventions.length > 0) {
      const db = await this.openDB()
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_INTERVENTIONS, 'readwrite')
        const store = tx.objectStore(STORE_INTERVENTIONS)

        let pending = gameSave.interventions.length
        let hasError = false

        const onError = (event: Event) => {
          if (!hasError) {
            hasError = true
            reject((event.target as IDBRequest).error)
          }
        }

        for (const intervention of gameSave.interventions) {
          const req = store.put(intervention)
          req.onerror = onError
          req.onsuccess = () => {
            pending--
            if (pending === 0 && !hasError) resolve()
          }
        }

        tx.onerror = onError
      })
    }
  }

  // ── Task 3.7: getStorageUsage ─────────────────────────────────────────────────

  async getStorageUsage(): Promise<{ used: number; quota: number }> {
    if (typeof navigator !== 'undefined' && navigator.storage) {
      try {
        const estimate = await navigator.storage.estimate()
        return {
          used: estimate.usage ?? 0,
          quota: estimate.quota ?? 0,
        }
      } catch {
        return { used: 0, quota: 0 }
      }
    }
    return { used: 0, quota: 0 }
  }

  // ── Utility: close the database connection ────────────────────────────────────

  close(): void {
    if (this.db) {
      this.db.close()
      this.db = null
    }
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer)
      this.debounceTimer = null
    }
  }
}

// ─── Helper: create a GameSave object ────────────────────────────────────────

export function createGameSave(
  worldState: WorldState,
  events: GameEvent[],
  interventions: PlayerIntervention[],
): GameSave {
  return {
    worldState,
    events,
    interventions,
    exportedAt: new Date().toISOString(),
    version: CURRENT_VERSION,
  }
}
