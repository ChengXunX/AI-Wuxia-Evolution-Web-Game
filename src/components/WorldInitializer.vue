<template>
  <!-- 世界初始化流程组件 -->
  <div class="world-initializer">
    <!-- 14.1: New game entry when no save exists -->
    <div v-if="phase === 'idle'" class="world-initializer__entry">
      <h1 class="world-initializer__title">AI 武侠江湖</h1>
      <p class="world-initializer__subtitle">AI 驱动自进化武侠世界</p>
      <button
        class="btn-new-game"
        @click="startNewGame"
        aria-label="开始新游戏"
      >
        开始新游戏
      </button>
    </div>

    <!-- 14.2: Loading state during initialization -->
    <div v-if="phase === 'loading'" class="world-initializer__loading">
      <div class="loading-spinner" aria-hidden="true"></div>
      <p class="world-initializer__loading-text">
        {{ loadingMessage }}
      </p>
      <p class="world-initializer__retry-info" v-if="retryCount > 0">
        重试中（{{ retryCount }} / 3）…
      </p>
    </div>

    <!-- 14.3: Error state -->
    <div v-if="phase === 'error'" class="world-initializer__error">
      <p class="world-initializer__error-text">{{ errorMessage }}</p>
      <button
        class="btn-retry"
        @click="startNewGame"
        aria-label="重新尝试"
      >
        重新尝试
      </button>
    </div>

    <!-- 14.5: World overview after successful initialization -->
    <div v-if="phase === 'overview'" class="world-initializer__overview">
      <h2 class="world-initializer__overview-title">江湖已成</h2>
      <p class="world-initializer__overview-subtitle">
        第一年第一月，天下风云初起
      </p>

      <!-- Faction list -->
      <div class="overview-section">
        <h3 class="overview-section__title">门派一览</h3>
        <ul class="overview-factions" role="list">
          <li
            v-for="faction in overviewFactions"
            :key="faction.id"
            class="overview-faction"
          >
            <span class="overview-faction__name">{{ faction.name }}</span>
            <span class="overview-faction__region">{{ faction.region }}</span>
            <span class="overview-faction__prestige">声望 {{ faction.prestige }}</span>
            <span class="overview-faction__members">{{ faction.memberIds.length }} 人</span>
          </li>
        </ul>
      </div>

      <!-- Enter game button -->
      <button
        class="btn-enter-game"
        @click="enterGame"
        aria-label="进入江湖"
      >
        进入江湖
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useGameStore } from '../store/gameStore'
import { AIEngine } from '../engine/AIEngine'
import { ConfigManager } from '../engine/ConfigManager'
import { StorageLayer } from '../storage/StorageLayer'
import type { Faction, WorldState } from '../types'

// ─── Emits ────────────────────────────────────────────────────────────────────

const emit = defineEmits<{
  'initialization-complete': []
}>()

// ─── Store ────────────────────────────────────────────────────────────────────

const store = useGameStore()

// ─── Local state ─────────────────────────────────────────────────────────────

type Phase = 'idle' | 'loading' | 'error' | 'overview'
const phase = ref<Phase>('idle')
const loadingMessage = ref('AI 正在创造武侠世界…')
const errorMessage = ref('')
const retryCount = ref(0)

// ─── Computed ────────────────────────────────────────────────────────────────

const overviewFactions = computed((): Faction[] => {
  if (!store.worldState) return []
  return Object.values(store.worldState.factions)
})

// ─── Actions ─────────────────────────────────────────────────────────────────

/**
 * 14.3: Start new game with up to 3 retries
 */
async function startNewGame(): Promise<void> {
  phase.value = 'loading'
  loadingMessage.value = 'AI 正在创造武侠世界…'
  retryCount.value = 0
  errorMessage.value = ''

  const configManager = new ConfigManager()
  const config = configManager.loadConfig()

  if (!config) {
    phase.value = 'error'
    errorMessage.value = '未找到 AI 接口配置，请先完成配置。'
    return
  }

  const aiEngine = new AIEngine(config)
  const maxRetries = 3
  let lastError = ''

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      if (attempt > 0) {
        retryCount.value = attempt
        loadingMessage.value = `AI 正在创造武侠世界…（第 ${attempt + 1} 次尝试）`
      }

      const initialWorld = await aiEngine.generateInitialWorld()

      // 14.4: Write data to GameStore and IndexedDB
      const factions: Record<string, Faction> = {}
      for (const faction of initialWorld.factions) {
        factions[faction.id] = faction
      }

      const npcs: Record<string, import('../types').NPC> = {}
      for (const npc of initialWorld.npcs) {
        npcs[npc.id] = npc
      }

      const worldState: WorldState = {
        currentMonth: 1,
        factions,
        npcs,
        interventionsThisMonth: 0,
        speed: 'medium',
        isPaused: true,
        version: '1.0.0',
      }

      store.worldState = worldState
      store.events = []
      store.interventions = []

      // Persist to IndexedDB
      try {
        const storage = new StorageLayer()
        await storage.saveGameState(worldState)
      } catch {
        // Non-critical: game can still run without persistence
      }

      // Success - show overview
      phase.value = 'overview'
      return
    } catch (err: unknown) {
      lastError = err instanceof Error ? err.message : '未知错误'
    }
  }

  // All retries failed
  phase.value = 'error'
  errorMessage.value = `世界创建失败：${lastError}。请检查 AI 接口配置后重试。`
}

/**
 * Enter the game after viewing the overview
 */
function enterGame(): void {
  emit('initialization-complete')
}
</script>

<style scoped>
/* ── Root ─────────────────────────────────────────────────────────────────── */

.world-initializer {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  background-color: #1a1a2e;
  color: #f5e6c8;
  font-family: 'Noto Serif SC', 'SimSun', serif;
  padding: 2rem;
}

/* ── Entry screen ─────────────────────────────────────────────────────────── */

.world-initializer__entry {
  text-align: center;
}

.world-initializer__title {
  font-size: 2.5rem;
  color: #c0392b;
  margin-bottom: 0.5rem;
  letter-spacing: 0.12em;
  font-weight: 700;
}

.world-initializer__subtitle {
  font-size: 1rem;
  color: #f5e6c8aa;
  margin-bottom: 2rem;
}

.btn-new-game {
  background-color: #7d1a1a;
  border: 2px solid #c0392b;
  border-radius: 6px;
  color: #f5e6c8;
  font-size: 1.1rem;
  padding: 12px 36px;
  cursor: pointer;
  font-family: inherit;
  letter-spacing: 0.08em;
  transition: background-color 0.2s, transform 0.1s;
}

.btn-new-game:hover {
  background-color: #a02020;
  transform: scale(1.02);
}

/* ── Loading screen ───────────────────────────────────────────────────────── */

.world-initializer__loading {
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.25rem;
}

.world-initializer__loading-text {
  font-size: 1.1rem;
  color: #f5e6c8;
  letter-spacing: 0.06em;
}

.world-initializer__retry-info {
  font-size: 0.85rem;
  color: #f5e6c877;
}

.loading-spinner {
  width: 48px;
  height: 48px;
  border: 3px solid #f5e6c822;
  border-top-color: #c0392b;
  border-radius: 50%;
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* ── Error screen ─────────────────────────────────────────────────────────── */

.world-initializer__error {
  text-align: center;
}

.world-initializer__error-text {
  font-size: 0.95rem;
  color: #c0392b;
  margin-bottom: 1.5rem;
  max-width: 400px;
  line-height: 1.6;
}

.btn-retry {
  background-color: #7d1a1a;
  border: 1px solid #c0392b66;
  border-radius: 4px;
  color: #f5e6c8;
  font-size: 0.9rem;
  padding: 8px 24px;
  cursor: pointer;
  font-family: inherit;
  letter-spacing: 0.06em;
  transition: background-color 0.15s;
}

.btn-retry:hover {
  background-color: #a02020;
}

/* ── Overview screen ──────────────────────────────────────────────────────── */

.world-initializer__overview {
  text-align: center;
  max-width: 600px;
  width: 100%;
}

.world-initializer__overview-title {
  font-size: 1.8rem;
  color: #c0392b;
  margin-bottom: 0.5rem;
  letter-spacing: 0.1em;
}

.world-initializer__overview-subtitle {
  font-size: 0.95rem;
  color: #f5e6c8aa;
  margin-bottom: 1.5rem;
}

/* ── Overview sections ────────────────────────────────────────────────────── */

.overview-section {
  margin-bottom: 1.5rem;
  text-align: left;
}

.overview-section__title {
  font-size: 1rem;
  color: #f5e6c8;
  margin-bottom: 0.75rem;
  padding-bottom: 0.5rem;
  border-bottom: 1px solid #f5e6c822;
  letter-spacing: 0.06em;
}

.overview-factions {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.overview-faction {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  background-color: #1e2535;
  border-radius: 4px;
  border: 1px solid #f5e6c811;
}

.overview-faction__name {
  font-size: 0.88rem;
  color: #f5e6c8;
  font-weight: 600;
  min-width: 80px;
}

.overview-faction__region {
  font-size: 0.78rem;
  color: #f5e6c877;
  flex: 1;
}

.overview-faction__prestige {
  font-size: 0.75rem;
  color: #f5e6c8aa;
}

.overview-faction__members {
  font-size: 0.75rem;
  color: #f5e6c866;
}

/* ── Enter game button ────────────────────────────────────────────────────── */

.btn-enter-game {
  background-color: #7d1a1a;
  border: 2px solid #c0392b;
  border-radius: 6px;
  color: #f5e6c8;
  font-size: 1rem;
  padding: 10px 32px;
  cursor: pointer;
  font-family: inherit;
  letter-spacing: 0.08em;
  transition: background-color 0.2s, transform 0.1s;
  margin-top: 1rem;
}

.btn-enter-game:hover {
  background-color: #a02020;
  transform: scale(1.02);
}
</style>
