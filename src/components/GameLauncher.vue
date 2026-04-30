<template>
  <!-- 游戏启动与存档管理组件 -->
  <div class="game-launcher">
    <!-- Loading state: checking for existing save -->
    <div v-if="phase === 'checking'" class="game-launcher__checking">
      <div class="loading-spinner" aria-hidden="true"></div>
      <p class="game-launcher__checking-text">正在探寻江湖旧迹…</p>
    </div>

    <!-- 15.3: Corrupted data handling -->
    <div v-if="phase === 'corrupted'" class="game-launcher__corrupted">
      <h2 class="game-launcher__corrupted-title">江湖旧迹有异</h2>
      <p class="game-launcher__corrupted-text">{{ corruptionMessage }}</p>
      <div class="game-launcher__corrupted-actions">
        <button class="btn-action btn-action--danger" @click="resetGame" v-tooltip="'清除所有数据，重新开始'" aria-label="重新修炼">
          重新修炼
        </button>
        <button class="btn-action" @click="importSave" v-tooltip="'从JSON文件导入存档'" aria-label="取回秘籍">
          取回秘籍
        </button>
      </div>
    </div>

    <!-- 15.1: No save found - show new game entry -->
    <div v-if="phase === 'no-save'" class="game-launcher__no-save">
      <WorldInitializer @initialization-complete="onInitComplete" />
    </div>

    <!-- 15.4 / 15.5: Save management overlay (accessible from settings) -->
    <div v-if="phase === 'ready'" class="game-launcher__ready">
      <slot></slot>
    </div>

    <!-- Hidden file input for import -->
    <input
      ref="fileInputRef"
      type="file"
      accept=".json"
      class="hidden-input"
      @change="handleFileImport"
      aria-label="选择存档文件"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useGameStore } from '../store/gameStore'
import { StorageLayer } from '../storage/StorageLayer'
import WorldInitializer from './WorldInitializer.vue'

// ─── Store ────────────────────────────────────────────────────────────────────

const store = useGameStore()

// ─── Local state ─────────────────────────────────────────────────────────────

type Phase = 'checking' | 'no-save' | 'corrupted' | 'ready'
const phase = ref<Phase>('checking')
const corruptionMessage = ref('')
const fileInputRef = ref<HTMLInputElement | null>(null)

// ─── Lifecycle ────────────────────────────────────────────────────────────────

onMounted(async () => {
  await checkForExistingSave()
})

// ─── 15.1: Startup detection ─────────────────────────────────────────────────

async function checkForExistingSave(): Promise<void> {
  phase.value = 'checking'

  try {
    const storage = new StorageLayer()
    const savedState = await storage.loadGameState()

    if (savedState === null) {
      // No save found - show new game
      phase.value = 'no-save'
      return
    }

    // 15.2: Restore complete world state
    store.worldState = savedState

    const events = await storage.loadEvents()
    store.events = events

    // Load interventions from full export
    try {
      const json = await storage.exportToJSON()
      const parsed = JSON.parse(json)
      store.interventions = Array.isArray(parsed.interventions) ? parsed.interventions : []
    } catch {
      store.interventions = []
    }

    phase.value = 'ready'
  } catch (err: unknown) {
    // 15.3: Corrupted data handling
    corruptionMessage.value = err instanceof Error
      ? `存档加载失败：${err.message}`
      : '存档数据损坏，无法正常加载。'
    phase.value = 'corrupted'
  }
}

// ─── Event handlers ──────────────────────────────────────────────────────────

function onInitComplete(): void {
  phase.value = 'ready'
}

async function resetGame(): Promise<void> {
  // Clear all stored data
  try {
    const storage = new StorageLayer()
    await storage.saveGameState({
      currentMonth: 0,
      factions: {},
      npcs: {},
      interventionsThisMonth: 0,
      speed: 'medium',
      isPaused: true,
      version: '1.0.0',
    })
  } catch {
    // Ignore storage errors during reset
  }

  store.worldState = null
  store.events = []
  store.interventions = []
  phase.value = 'no-save'
}

// ─── 15.4: Export save ───────────────────────────────────────────────────────

async function exportSave(): Promise<void> {
  try {
    const storage = new StorageLayer()
    const json = await storage.exportToJSON()

    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `wuxia-save-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  } catch {
    // Export failure is non-critical
  }
}

// ─── 15.5: Import save ───────────────────────────────────────────────────────

function importSave(): void {
  fileInputRef.value?.click()
}

async function handleFileImport(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  try {
    const json = await file.text()
    const storage = new StorageLayer()
    await storage.importFromJSON(json)

    // Reload state from storage
    await checkForExistingSave()
  } catch (err: unknown) {
    corruptionMessage.value = err instanceof Error
      ? `导入失败：${err.message}`
      : '导入的存档文件格式不正确。'
    phase.value = 'corrupted'
  } finally {
    // Reset file input
    input.value = ''
  }
}

// ─── Expose methods for parent components ────────────────────────────────────

defineExpose({
  exportSave,
  importSave,
})
</script>

<style scoped>
.game-launcher {
  height: 100vh;
  display: flex;
  flex-direction: column;
}

.game-launcher__ready {
  height: 100%;
  display: flex;
  flex-direction: column;
}

/* ── Checking state ───────────────────────────────────────────────────────── */

.game-launcher__checking {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100vh;
  gap: 1.25rem;
}

.game-launcher__checking-text {
  font-size: 1rem;
  color: #f5e6c8aa;
  letter-spacing: 0.06em;
}

.loading-spinner {
  width: 40px;
  height: 40px;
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

/* ── Corrupted state ──────────────────────────────────────────────────────── */

.game-launcher__corrupted {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100vh;
  gap: 1rem;
  padding: 2rem;
  text-align: center;
}

.game-launcher__corrupted-title {
  font-size: 1.4rem;
  color: #c0392b;
  letter-spacing: 0.08em;
}

.game-launcher__corrupted-text {
  font-size: 0.9rem;
  color: #f5e6c8aa;
  max-width: 400px;
  line-height: 1.6;
}

.game-launcher__corrupted-actions {
  display: flex;
  gap: 12px;
  margin-top: 1rem;
}

/* ── No save state ────────────────────────────────────────────────────────── */

.game-launcher__no-save {
  height: 100vh;
}

/* ── Buttons ──────────────────────────────────────────────────────────────── */

.btn-action {
  background-color: #1e2535;
  border: 1px solid #f5e6c833;
  border-radius: 4px;
  color: #f5e6c8;
  font-size: 0.88rem;
  padding: 8px 20px;
  cursor: pointer;
  font-family: inherit;
  letter-spacing: 0.04em;
  transition: background-color 0.15s;
}

.btn-action:hover {
  background-color: #2a3548;
}

.btn-action--danger {
  background-color: #7d1a1a;
  border-color: #c0392b66;
}

.btn-action--danger:hover {
  background-color: #a02020;
}

/* ── Hidden input ─────────────────────────────────────────────────────────── */

.hidden-input {
  display: none;
}
</style>
