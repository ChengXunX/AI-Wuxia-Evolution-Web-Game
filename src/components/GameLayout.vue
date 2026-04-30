<template>
  <div class="game-layout">
    <!-- ── Top bar ──────────────────────────────────────────────────────────── -->
    <TopBar
      @speed-change="handleSpeedChange"
      @toggle-pause="handleTogglePause"
      @open-settings="showSettings = true"
      @open-token-detail="showTokenDetail = true"
    />

    <!-- ── Storage warning banner ──────────────────────────────────────────── -->
    <div v-if="showStorageWarning" class="storage-banner" role="alert">
      <span class="storage-banner__text">
        内力积蓄过盛，建议清理旧日江湖记录
      </span>
      <button class="storage-banner__btn" v-tooltip="'清除旧事件释放存储空间'" @click="handleClearOldEvents">清心</button>
    </div>

    <!-- ── Main content area ───────────────────────────────────────────────── -->
    <div class="game-layout__body">
      <!-- Left: map area (main content) -->
      <main class="game-layout__map">
        <WorldMap />
      </main>

      <!-- Right: sidebar (docked panels only) -->
      <aside v-if="panelState.hasDockedPanels()" class="game-layout__sidebar">
        <DraggablePanel
          v-if="panelState.isPanelVisible('npc') && panelState.isPanelDocked('npc')"
          panel-id="npc"
          :docked="true"
          :title="panelState.getPanelTitle('npc')"
          :position="panelState.panels.npc?.position ?? { x: 0, y: 0 }"
          :docked-height="panelState.panels.npc?.dockedHeight ?? 400"
          @undock-and-drag="(x: number, y: number) => handleUndockAndDrag('npc', x, y)"
          @update-docked-height="(h: number) => panelState.updatePanelHeight('npc', h)"
        >
          <NPCPanel @open-faction-creator="showFactionCreator = true" @open-npc-creator="showNPCCreator = true" />
        </DraggablePanel>

        <DraggablePanel
          v-if="panelState.isPanelVisible('eventLog') && panelState.isPanelDocked('eventLog')"
          panel-id="eventLog"
          :docked="true"
          :title="panelState.getPanelTitle('eventLog')"
          :position="panelState.panels.eventLog?.position ?? { x: 0, y: 0 }"
          :docked-height="panelState.panels.eventLog?.dockedHeight ?? 400"
          @undock-and-drag="(x: number, y: number) => handleUndockAndDrag('eventLog', x, y)"
          @update-docked-height="(h: number) => panelState.updatePanelHeight('eventLog', h)"
        >
          <EventLog />
        </DraggablePanel>

        <DraggablePanel
          v-if="panelState.isPanelVisible('intervention') && panelState.isPanelDocked('intervention')"
          panel-id="intervention"
          :docked="true"
          :title="panelState.getPanelTitle('intervention')"
          :position="panelState.panels.intervention?.position ?? { x: 0, y: 0 }"
          :docked-height="panelState.panels.intervention?.dockedHeight ?? 400"
          @undock-and-drag="(x: number, y: number) => handleUndockAndDrag('intervention', x, y)"
          @update-docked-height="(h: number) => panelState.updatePanelHeight('intervention', h)"
        >
          <InterventionPanel />
        </DraggablePanel>
      </aside>
    </div>

    <!-- ── Floating panels ─────────────────────────────────────────────────── -->
    <DraggablePanel
      v-for="fp in panelState.getFloatingPanels()"
      :key="fp.id"
      :panel-id="fp.id"
      :docked="false"
      :title="panelState.getPanelTitle(fp.id)"
      :position="fp.position"
      :size="fp.size"
      @toggle-dock="panelState.setPanelDocked(fp.id, true)"
      @update-position="(x: number, y: number) => panelState.updatePanelPosition(fp.id, x, y)"
      @update-size="(w: number, h: number) => panelState.updatePanelSize(fp.id, w, h)"
    >
      <NPCPanel v-if="fp.id === 'npc'" @open-faction-creator="showFactionCreator = true" @open-npc-creator="showNPCCreator = true" />
      <EventLog v-if="fp.id === 'eventLog'" />
      <InterventionPanel v-if="fp.id === 'intervention'" />
    </DraggablePanel>

    <!-- ── AI loading overlay ───────────────────────────────────────────────── -->
    <Transition name="fade">
      <div v-if="store.isLoading" class="loading-overlay" aria-live="polite" aria-busy="true">
        <div class="loading-overlay__content">
          <div class="loading-spinner" aria-hidden="true"></div>
          <p class="loading-overlay__message">
            {{ store.loadingMessage || '天机运转中…' }}
          </p>
        </div>
      </div>
    </Transition>

    <!-- ── Settings modal ──────────────────────────────────────────────────── -->
    <SettingsModal v-model="showSettings" @save="handleSettingsSave" />

    <!-- ── Tutorial overlay ──────────────────────────────────────────────────── -->
    <TutorialOverlay
      :visible="showTutorial"
      @complete="handleTutorialComplete"
    />

    <!-- ── AI Error dialog ────────────────────────────────────────────────────── -->
    <Teleport to="body">
      <div v-if="showAIError" class="ai-error-overlay">
        <div class="ai-error-dialog">
          <div class="ai-error-icon">⚠</div>
          <h3 class="ai-error-title">天机断裂</h3>
          <p class="ai-error-desc">
            天机阁连接断绝，时光推演已停滞。
            <br /><br />
            请检查 network 连接与天机配置后重试。
          </p>
          <p class="ai-error-message">{{ aiErrorMessage }}</p>
          <div class="ai-error-actions">
            <button class="ai-error-btn ai-error-btn--secondary" v-tooltip="'暂时关闭提示'" @click="handleAIErrorDismiss">
              稍后再议
            </button>
            <button class="ai-error-btn ai-error-btn--primary" v-tooltip="'打开设置重新配置AI连接'" @click="handleReconfigureAI">
              重修天机
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ── Resume dialog (always paused on load) ───────────────────────────── -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showResumeDialog" class="resume-overlay" @click.self="handleResumeDialogClose">
          <div class="resume-dialog">
            <h3 class="resume-title">时光凝滞</h3>
            <p class="resume-desc">
              江湖静默，万物止息。
              <br />
              是否继续推演天机？
            </p>
            <div class="resume-actions">
              <button class="resume-btn resume-btn--primary" v-tooltip="'启动时间流转，天机重新运转'" @click="handleResumeDialogClose">
                继续推演
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ── Faction Creator modal ──────────────────────────────────────────── -->
    <FactionCreator
      :visible="showFactionCreator"
      @close="showFactionCreator = false"
    />

    <!-- ── NPC Creator modal ─────────────────────────────────────────────── -->
    <NPCCreator
      :visible="showNPCCreator"
      @close="showNPCCreator = false"
    />

    <!-- ── Token detail modal ────────────────────────────────────────────── -->
    <TokenDetailModal
      :visible="showTokenDetail"
      @close="showTokenDetail = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useGameStore } from '../store/gameStore'
import { StorageLayer } from '../storage/StorageLayer'
import { WorldSimulator } from '../engine/WorldSimulator'
import { AIEngine } from '../engine/AIEngine'
import { configManager } from '../engine/ConfigManager'
import { usePanelState } from '../composables/usePanelState'
import TopBar from './TopBar.vue'
import SettingsModal from './SettingsModal.vue'
import WorldMap from './WorldMap.vue'
import NPCPanel from './NPCPanel.vue'
import EventLog from './EventLog.vue'
import InterventionPanel from './InterventionPanel.vue'
import DraggablePanel from './DraggablePanel.vue'
import TutorialOverlay from './TutorialOverlay.vue'
import FactionCreator from './FactionCreator.vue'
import NPCCreator from './NPCCreator.vue'
import TokenDetailModal from './TokenDetailModal.vue'

// ─── Store ───────────────────────────────────────────────────────────────────

const store = useGameStore()
const panelState = usePanelState()

// ─── Local state ─────────────────────────────────────────────────────────────

const showSettings = ref(false)
const showStorageWarning = ref(false)
const showNPCCreator = ref(false)
const showTutorial = ref(false)
const showAIError = ref(false)
const showResumeDialog = ref(false)
const showFactionCreator = ref(false)
const showTokenDetail = ref(false)
const aiErrorMessage = ref('')

// ─── WorldSimulator ──────────────────────────────────────────────────────────

let simulator: WorldSimulator | null = null

function initSimulator(): void {
  // 先暂停旧模拟器，避免旧 interval 继续运行
  if (simulator) {
    simulator.pause()
  }

  const config = configManager.loadConfig()
  if (!config) return

  const aiEngine = new AIEngine(config)
  simulator = new WorldSimulator(aiEngine, store, {
    resetMonthlyTokens: () => { store.tokensThisMonth = 0 },
    addTokens: (n) => { store.totalTokensUsed += n; store.tokensThisMonth += n },
    updateFactionPrestige: (id, delta) => store.updateFactionPrestige(id, delta),
    appendEvents: (events) => store.appendEvents(events),
    updateNPCInnerState: (id, state) => store.updateNPCInnerState(id, state),
  })

  // 监听AI错误
  simulator.onError((err) => {
    console.error('[GameLayout] AI error:', err)
    showAIError.value = true
    aiErrorMessage.value = err instanceof Error ? err.message : 'AI 连接失败'
    simulator?.pause()
  })
}

function handleAIErrorDismiss() {
  showAIError.value = false
}

function handleReconfigureAI() {
  showAIError.value = false
  showSettings.value = true
}

// ─── Storage usage check ─────────────────────────────────────────────────────

/** 50 MB threshold in bytes */
const STORAGE_WARNING_THRESHOLD = 50 * 1024 * 1024

onMounted(async () => {
  // 从存储加载游戏状态
  await store.initializeFromStorage()

  try {
    const storage = new StorageLayer()
    const { used } = await storage.getStorageUsage()
    if (used > STORAGE_WARNING_THRESHOLD) {
      showStorageWarning.value = true
    }
  } catch {
    // Non-critical — silently ignore storage check failures
  }

  // 检查是否需要显示新手教程
  const tutorialDone = localStorage.getItem('wuxia_tutorial_done') === 'true'
  if (!tutorialDone) {
    showTutorial.value = true
  }

  // 初始化模拟器
  initSimulator()

  // 注册页面可见性变化监听（暂停 on leave）
  document.addEventListener('visibilitychange', onVisibilityChange)

  // 首次从配置向导进入时跳过弹窗
  const isFirstEntry = localStorage.getItem('wuxia_first_entry') === 'true'
  if (isFirstEntry) {
    localStorage.removeItem('wuxia_first_entry')
  }

  if (store.worldState) {
    if (isFirstEntry && !tutorialDone) {
      // 首次进入 + 教程未完成 → 暂停等待教程结束后自动启动
      store.setPaused(true)
      simulator?.pause()
    } else if (isFirstEntry && tutorialDone) {
      // 首次进入 + 教程已完成 → 直接运行
      store.setPaused(false)
      simulator?.resume()
    } else {
      // 非首次进入（页面刷新等）→ 暂停并显示继续弹框
      store.setPaused(true)
      simulator?.pause()
      showResumeDialog.value = true
    }
  }
})

onUnmounted(() => {
  simulator?.pause()
  simulator = null
  document.removeEventListener('visibilitychange', onVisibilityChange)
})

// ─── Tutorial complete → auto-start game ─────────────────────────────────────

function handleTutorialComplete() {
  showTutorial.value = false
  // 教程完成后自动启动游戏
  if (store.worldState?.isPaused && simulator) {
    store.setPaused(false)
    simulator.resume()
  }
}

// ─── Pause on page leave (configurable) ──────────────────────────────────────

function onVisibilityChange() {
  const pauseOnLeave = localStorage.getItem('wuxia_pause_on_leave') !== 'false'
  if (!pauseOnLeave || !simulator) return

  if (document.hidden) {
    // 页面隐藏时暂停
    if (!store.worldState?.isPaused) {
      simulator.pause()
      store.setPaused(true)
    }
  }
  // 页面恢复时不自动启动，让用户手动点"再战"
}

// ─── Event handlers ──────────────────────────────────────────────────────────

/**
 * Speed change from TopBar — update simulator speed.
 */
function handleSpeedChange(speed: 'slow' | 'medium' | 'fast') {
  store.setSpeed(speed)
  simulator?.setSpeed(speed)
}

/**
 * Pause / resume toggle from TopBar — toggle simulator.
 */
function handleTogglePause() {
  if (!simulator) return

  if (store.worldState?.isPaused) {
    simulator.resume()
  } else {
    simulator.pause()
  }
}

/**
 * Clear old events — hide banner.
 */
function handleClearOldEvents() {
  showStorageWarning.value = false
}

/**
 * 设置保存后重新初始化模拟器
 */
function handleSettingsSave() {
  initSimulator()
  // 重新连接后自动启动游戏
  if (store.worldState?.isPaused && simulator) {
    simulator.resume()
  }
}

function handleResumeDialogClose() {
  showResumeDialog.value = false
  if (store.worldState?.isPaused && simulator) {
    store.setPaused(false)
    simulator.resume()
  }
}

function handleUndockAndDrag(panelId: string, x: number, y: number): void {
  panelState.setPanelDocked(panelId, false)
  panelState.updatePanelPosition(panelId, x, y)
}
</script>

<style scoped>
/* ── Root layout ──────────────────────────────────────────────────────────── */

.game-layout {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  background-color: var(--ink-nong, #12100c);
  color: var(--text-primary, #e8dcc8);
  background-image:
    radial-gradient(ellipse at 20% 40%, rgba(200, 180, 150, 0.03) 0%, transparent 50%),
    radial-gradient(ellipse at 80% 60%, rgba(200, 180, 150, 0.02) 0%, transparent 50%);
}

/* ── Storage warning banner (古卷风格) ────────────────────────────────────── */

.storage-banner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  padding: 0.5rem 1.5rem;
  background: linear-gradient(90deg, #1a120d 0%, #2a1a10 50%, #1a120d 100%);
  border-bottom: 1px solid #c0392b33;
  border-top: 1px solid #c9b89618;
  flex-shrink: 0;
}

.storage-banner__text {
  font-size: 0.875rem;
  color: var(--text-secondary, #c9b896);
  letter-spacing: 0.04em;
}

.storage-banner__btn {
  background: transparent;
  border: 1px solid var(--cinnabar, #c0392b);
  color: var(--cinnabar, #c0392b);
  cursor: pointer;
  font-size: 0.78rem;
  padding: 0.2rem 0.7rem;
  transition: all 0.15s;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.08em;
  position: relative;
}

.storage-banner__btn::after {
  content: '';
  position: absolute;
  inset: -3px;
  border: 1px solid #c0392b22;
  pointer-events: none;
}

.storage-banner__btn:hover {
  background-color: #c0392b22;
}

/* ── Body: map + sidebar ──────────────────────────────────────────────────── */

.game-layout__body {
  display: flex;
  flex: 1;
  overflow: hidden;
}

/* Left: map area */
.game-layout__map {
  flex: 1;
  overflow: hidden;
  border-right: 1px solid #c9b89618;
  position: relative;
}

/* 水墨晕染分隔线 */
.game-layout__map::after {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 1px;
  background: linear-gradient(
    to bottom,
    transparent 0%,
    #c0392b33 20%,
    #c9b89622 50%,
    #c0392b33 80%,
    transparent 100%
  );
}

/* Right: sidebar */
.game-layout__sidebar {
  width: 320px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  overflow-x: hidden;
  border-left: none;
  background-color: #0f0d0a;
}

/* ── AI loading overlay (水墨旋转) ────────────────────────────────────────── */

.loading-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(10, 10, 15, 0.88);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 900;
  background-image:
    radial-gradient(ellipse at 50% 50%, rgba(200, 180, 150, 0.02) 0%, transparent 60%);
}

.loading-overlay__content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
}

.loading-overlay__message {
  color: var(--text-primary, #e8dcc8);
  font-size: 1.1rem;
  letter-spacing: 0.12em;
  text-align: center;
  max-width: 320px;
  font-family: 'Ma Shan Zheng', serif;
}

/* 水墨旋转加载器 */
.loading-spinner {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  position: relative;
  animation: ink-spin 1.2s ease-in-out infinite;
}

.loading-spinner::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid transparent;
  border-top-color: var(--cinnabar, #c0392b);
  border-right-color: #c9b89644;
}

.loading-spinner::after {
  content: '';
  position: absolute;
  inset: 6px;
  border-radius: 50%;
  border: 1px solid transparent;
  border-bottom-color: #c9b89633;
  border-left-color: var(--cinnabar, #c0392b);
  animation: ink-spin 0.8s linear reverse infinite;
}

@keyframes ink-spin {
  to { transform: rotate(360deg); }
}

/* ── Fade transition ─────────────────────────────────────────────────────── */

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* ── AI Error dialog (宣纸弹窗) ──────────────────────────────────────────── */

.ai-error-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(5, 5, 8, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
}

.ai-error-dialog {
  background: linear-gradient(180deg, #1a1510 0%, #221c14 50%, #1a1510 100%);
  border: 1px solid #e74c3c33;
  border-top: 2px solid #e74c3c66;
  padding: 2rem;
  max-width: 400px;
  width: 90%;
  text-align: center;
  box-shadow:
    0 0 40px rgba(0, 0, 0, 0.6),
    inset 0 0 30px rgba(0, 0, 0, 0.2);
  position: relative;
}

.ai-error-dialog::before {
  content: '';
  position: absolute;
  top: -1px;
  left: 20%;
  right: 20%;
  height: 1px;
  background: linear-gradient(90deg, transparent, #e74c3c44, transparent);
}

.ai-error-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
  filter: drop-shadow(0 0 8px rgba(231, 76, 60, 0.3));
}

.ai-error-title {
  font-size: 1.3rem;
  color: #e74c3c;
  margin: 0 0 1rem;
  letter-spacing: 0.12em;
  font-family: 'Ma Shan Zheng', serif;
}

.ai-error-desc {
  font-size: 0.88rem;
  color: var(--text-secondary, #c9b896);
  line-height: 1.7;
  margin: 0 0 0.75rem;
}

.ai-error-message {
  font-size: 0.78rem;
  color: var(--text-muted, #8a7e6a);
  background-color: #0a0a0f;
  padding: 0.5rem 0.75rem;
  border: 1px solid #c9b89611;
  margin: 0 0 1.25rem;
  word-break: break-all;
}

.ai-error-actions {
  display: flex;
  gap: 0.75rem;
  justify-content: center;
}

.ai-error-btn {
  border: none;
  cursor: pointer;
  font-size: 0.88rem;
  padding: 0.55rem 1.2rem;
  transition: all 0.15s;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.06em;
  position: relative;
}

.ai-error-btn--secondary {
  background: transparent;
  border: 1px solid #c9b89633;
  color: var(--text-secondary, #c9b896);
}

.ai-error-btn--secondary:hover {
  border-color: #c9b89655;
  background-color: #c9b89608;
}

.ai-error-btn--primary {
  background: transparent;
  border: 2px solid var(--cinnabar, #c0392b);
  color: var(--cinnabar, #c0392b);
}

.ai-error-btn--primary::after {
  content: '';
  position: absolute;
  inset: -4px;
  border: 1px solid #c0392b22;
  pointer-events: none;
}

.ai-error-btn--primary:hover {
  background-color: #c0392b18;
  box-shadow: 0 0 12px rgba(192, 57, 43, 0.15);
}

/* ── Resume dialog (水墨弹窗) ────────────────────────────────────────────── */

.resume-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(5, 5, 8, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  background-image:
    radial-gradient(ellipse at 50% 50%, rgba(200, 180, 150, 0.015) 0%, transparent 50%);
}

.resume-dialog {
  background: linear-gradient(180deg, #1a1510 0%, #221c14 50%, #1a1510 100%);
  border: 1px solid #c0392b22;
  border-top: 2px solid #c0392b44;
  padding: 2.5rem 2rem;
  max-width: 380px;
  width: 90%;
  text-align: center;
  box-shadow:
    0 0 60px rgba(0, 0, 0, 0.5),
    inset 0 0 40px rgba(0, 0, 0, 0.15);
  position: relative;
}

.resume-dialog::before {
  content: '';
  position: absolute;
  top: -1px;
  left: 15%;
  right: 15%;
  height: 1px;
  background: linear-gradient(90deg, transparent, #c0392b33, transparent);
}

/* 四角云纹装饰 */
.resume-dialog::after {
  content: '';
  position: absolute;
  inset: 8px;
  border: 1px solid #c9b8960a;
  pointer-events: none;
}

.resume-title {
  font-size: 1.5rem;
  color: var(--cinnabar, #c0392b);
  margin: 0 0 1.2rem;
  letter-spacing: 0.15em;
  font-family: 'Ma Shan Zheng', serif;
  text-shadow: 0 0 20px rgba(192, 57, 43, 0.2);
}

.resume-desc {
  font-size: 0.92rem;
  color: var(--text-secondary, #c9b896);
  line-height: 1.9;
  margin: 0 0 1.5rem;
}

.resume-actions {
  display: flex;
  justify-content: center;
}

.resume-btn {
  border: none;
  cursor: pointer;
  font-size: 0.95rem;
  padding: 0.6rem 2rem;
  transition: all 0.2s;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.1em;
  position: relative;
}

.resume-btn--primary {
  background: transparent;
  border: 2px solid var(--cinnabar, #c0392b);
  color: var(--cinnabar, #c0392b);
}

.resume-btn--primary::after {
  content: '';
  position: absolute;
  inset: -5px;
  border: 1px solid #c0392b22;
  pointer-events: none;
}

.resume-btn--primary:hover {
  background-color: #c0392b18;
  box-shadow: 0 0 20px rgba(192, 57, 43, 0.15);
  text-shadow: 0 0 8px rgba(192, 57, 43, 0.3);
}
</style>
