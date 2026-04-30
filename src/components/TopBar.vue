<template>
  <div class="top-bar-wrapper">
    <header class="top-bar">
      <!-- Game time display -->
      <div class="top-bar__time">
        <span class="time-label">{{ gameTimeLabel }}</span>
        <span v-if="tokenDisplay" class="token-display" v-tooltip="'本月消耗 / 累计消耗 — 点击查看详情'" @click="emit('open-token-detail')">
          <span class="token-icon">气</span>
          {{ tokenDisplay }}
        </span>
      </div>

      <!-- Speed controls -->
      <div class="top-bar__controls">
        <div class="speed-group">
          <span class="controls-label">时光流速</span>
          <button
            class="btn btn--speed"
            :class="{ 'btn--speed-active': currentSpeed === 'slow' }"
            :disabled="isPaused"
            v-tooltip="'时光流转：缓慢（每月间隔较长）'"
            @click="handleSpeedChange('slow')"
          >
            缓
          </button>
          <button
            class="btn btn--speed"
            :class="{ 'btn--speed-active': currentSpeed === 'medium' }"
            :disabled="isPaused"
            v-tooltip="'时光流转：正常'"
            @click="handleSpeedChange('medium')"
          >
            常
          </button>
          <button
            class="btn btn--speed"
            :class="{ 'btn--speed-active': currentSpeed === 'fast' }"
            :disabled="isPaused"
            v-tooltip="'时光流转：急速（每月间隔较短）'"
            @click="handleSpeedChange('fast')"
          >
            疾
          </button>
        </div>

        <!-- Pause / Resume -->
        <button
          class="btn btn--pause"
          :class="{ 'btn--paused': isPaused }"
          v-tooltip="isPaused ? '恢复时间流转' : '暂停时间流转'"
          @click="handleTogglePause"
        >
          {{ isPaused ? '再战' : '止戈' }}
        </button>

        <!-- Menu -->
        <div class="menu-container">
          <button class="btn btn--menu" v-tooltip="'打开菜单'" @click="showMenu = !showMenu">
            ☰
          </button>
          <div v-if="showMenu" class="menu-dropdown">
            <button class="menu-item" v-tooltip="'配置AI天机连接'" @click="handleOpenSettings">天机阁</button>
            <button class="menu-item" v-tooltip="'创建新的门派势力'" @click="handleOpenFactionCreator">开宗立派</button>
            <button class="menu-item" v-tooltip="'招募新人物加入江湖'" @click="handleOpenNPCCreator">招募新人</button>
            <div class="menu-divider" />
            <button class="menu-item" v-tooltip="panelState.isPanelVisible('npc') ? '隐藏英雄录面板' : '显示英雄录面板'" @click="panelState.togglePanel('npc')">
              {{ panelState.isPanelVisible('npc') ? '隐' : '现' }} · 英雄录
            </button>
            <button class="menu-item" v-tooltip="panelState.isPanelVisible('eventLog') ? '隐藏风云录面板' : '显示风云录面板'" @click="panelState.togglePanel('eventLog')">
              {{ panelState.isPanelVisible('eventLog') ? '隐' : '现' }} · 风云录
            </button>
            <button class="menu-item" v-tooltip="panelState.isPanelVisible('intervention') ? '隐藏暗中布局面板' : '显示暗中布局面板'" @click="panelState.togglePanel('intervention')">
              {{ panelState.isPanelVisible('intervention') ? '隐' : '现' }} · 暗手
            </button>
            <div class="menu-divider" />
            <button class="menu-item" v-tooltip="pauseOnLeave ? '切换为：离开页面时继续运行' : '切换为：离开页面时自动暂停'" @click="togglePauseOnLeave">
              {{ pauseOnLeave ? '停' : '行' }} · 离时{{ pauseOnLeave ? '暂停' : '继续' }}
            </button>
            <div class="menu-divider" />
            <button class="menu-item" v-tooltip="'将当前存档导出为JSON文件'" @click="handleExportSave">藏之秘府</button>
            <button class="menu-item" v-tooltip="'从JSON文件导入存档'" @click="handleImportSave">取回秘籍</button>
            <div class="menu-divider" />
            <button class="menu-item menu-item--danger" v-tooltip="'清除所有数据，重新开始'" @click="handleClearData">重新修炼</button>
          </div>
        </div>
      </div>
    </header>

    <!-- Confirm dialog for clear data -->
    <Teleport to="body">
      <div v-if="showClearConfirm" class="confirm-overlay">
        <div class="confirm-dialog">
          <h3 class="confirm-title">当真要废去全身功力？</h3>
          <p class="confirm-desc">
            此举将抹去江湖一切痕迹——门派、英雄、恩怨情仇，尽数归于虚无。
            <br /><br />
            <strong>此去经年，往事不可追！</strong>
          </p>
          <div class="confirm-actions">
            <button class="confirm-btn confirm-btn--cancel" @click="showClearConfirm = false">
              罢了
            </button>
            <button class="confirm-btn confirm-btn--danger" @click="confirmClearData">
              废功
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Hidden file input for import -->
    <input
      ref="fileInputRef"
      type="file"
      accept=".json"
      style="display: none"
      @change="handleFileSelect"
    />

    <!-- Faction Creator modal -->
    <FactionCreator
      :visible="showFactionCreator"
      @close="showFactionCreator = false"
    />

    <!-- NPC Creator modal -->
    <NPCCreator
      :visible="showNPCCreator"
      @close="showNPCCreator = false"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useGameStore } from '../store/gameStore'
import { StorageLayer } from '../storage/StorageLayer'
import { usePanelState } from '../composables/usePanelState'
import FactionCreator from './FactionCreator.vue'
import NPCCreator from './NPCCreator.vue'

// ─── Emits ───────────────────────────────────────────────────────────────────

const emit = defineEmits<{
  'speed-change': [speed: 'slow' | 'medium' | 'fast']
  'toggle-pause': []
  'open-settings': []
  'open-token-detail': []
}>()

// ─── Store ───────────────────────────────────────────────────────────────────

const store = useGameStore()
const panelState = usePanelState()

// ─── Computed ────────────────────────────────────────────────────────────────

/** Current speed from world state, defaulting to 'medium' */
const currentSpeed = computed<'slow' | 'medium' | 'fast'>(() => {
  return store.worldState?.speed ?? 'medium'
})

/** Whether the game is currently paused */
const isPaused = computed<boolean>(() => {
  return store.worldState?.isPaused ?? false
})

/**
 * Converts the raw currentMonth number into a "第X年第X月" label.
 * Month 1 = 第1年第1月, Month 13 = 第2年第1月, etc.
 */
const gameTimeLabel = computed<string>(() => {
  const month = store.currentMonth
  const year = Math.ceil(month / 12)
  const monthInYear = ((month - 1) % 12) + 1
  return `第${year}年第${monthInYear}月`
})

/** Token display: format as X.XK or raw number — always show monthly + total */
const tokenDisplay = computed<string>(() => {
  const monthly = store.tokensThisMonth
  const total = store.totalTokensUsed
  const fmt = (n: number) => n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n)
  return `${fmt(monthly)} / ${fmt(total)}`
})

// ─── Local state ─────────────────────────────────────────────────────────────

const showMenu = ref(false)
const showClearConfirm = ref(false)
const showFactionCreator = ref(false)
const showNPCCreator = ref(false)
const pauseOnLeave = ref(localStorage.getItem('wuxia_pause_on_leave') !== 'false')

function togglePauseOnLeave() {
  pauseOnLeave.value = !pauseOnLeave.value
  localStorage.setItem('wuxia_pause_on_leave', String(pauseOnLeave.value))
}
const fileInputRef = ref<HTMLInputElement | null>(null)

// ─── Handlers ────────────────────────────────────────────────────────────────

function handleSpeedChange(speed: 'slow' | 'medium' | 'fast') {
  emit('speed-change', speed)
}

function handleTogglePause() {
  emit('toggle-pause')
}

function handleOpenSettings() {
  showMenu.value = false
  emit('open-settings')
}

function handleOpenFactionCreator() {
  showMenu.value = false
  showFactionCreator.value = true
}

function handleOpenNPCCreator() {
  showMenu.value = false
  showNPCCreator.value = true
}

// ─── Menu actions ────────────────────────────────────────────────────────────

async function handleExportSave() {
  showMenu.value = false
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
  } catch (err) {
    console.error('Export failed:', err)
    alert('秘府封印失败')
  }
}

function handleImportSave() {
  showMenu.value = false
  fileInputRef.value?.click()
}

async function handleFileSelect(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  try {
    const text = await file.text()
    const storage = new StorageLayer()
    await storage.importFromJSON(text)
    alert('秘籍已归位！江湖将重新展开。')
    window.location.reload()
  } catch (err) {
    console.error('Import failed:', err)
    alert(`秘籍有误：${err instanceof Error ? err.message : '字迹模糊，难以辨认'}`)
  }

  input.value = ''
}

function handleClearData() {
  showMenu.value = false
  showClearConfirm.value = true
}

async function confirmClearData() {
  showClearConfirm.value = false

  // 清除 localStorage
  localStorage.removeItem('wuxia_config')
  localStorage.removeItem('wuxia_configured')
  localStorage.removeItem('wuxia_tutorial_done')
  localStorage.removeItem('wuxia_panel_state')
  localStorage.removeItem('wuxia_pause_on_leave')
  localStorage.removeItem('wuxia_total_tokens')
  localStorage.removeItem('wuxia_first_entry')

  // 清除 IndexedDB
  try {
    const storage = new StorageLayer()
    storage.close()
  } catch {
    // Ignore errors
  }

  // 删除 IndexedDB 数据库
  try {
    await indexedDB.deleteDatabase('wuxia_world_db')
  } catch {
    // Ignore errors
  }

  // 重新加载页面
  window.location.href = '#/config'
  window.location.reload()
}
</script>

<style scoped>
.top-bar-wrapper {
  flex-shrink: 0;
}

.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 1.5rem;
  height: 56px;
  background: linear-gradient(180deg, #0f0d0a 0%, #12100c 100%);
  border-bottom: 1px solid #c9b89618;
  flex-shrink: 0;
  position: relative;
}

/* 底部水墨晕染线 */
.top-bar::after {
  content: '';
  position: absolute;
  bottom: -1px;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent 0%, #c0392b22 20%, #c9b89618 50%, #c0392b22 80%, transparent 100%);
}

/* ── Time display ─────────────────────────────────────────────────────────── */

.top-bar__time {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.time-label {
  font-size: 1.15rem;
  color: var(--text-primary, #e8dcc8);
  letter-spacing: 0.12em;
  font-family: 'Ma Shan Zheng', serif;
  text-shadow: 0 0 12px rgba(200, 180, 150, 0.1);
}

/* 墨印风格 token 标签 */
.token-display {
  font-size: 0.75rem;
  color: var(--cinnabar, #c0392b);
  background: transparent;
  border: 1px solid var(--cinnabar, #c0392b);
  padding: 1px 8px;
  margin-left: 0.75rem;
  letter-spacing: 0.06em;
  cursor: pointer;
  transition: all 0.2s;
  font-family: 'Ma Shan Zheng', serif;
  position: relative;
}

.token-display::after {
  content: '';
  position: absolute;
  inset: -3px;
  border: 1px solid #c0392b1a;
  pointer-events: none;
}

.token-display:hover {
  background-color: #c0392b18;
  box-shadow: 0 0 8px rgba(192, 57, 43, 0.15);
}

.token-icon {
  font-weight: 700;
  margin-right: 2px;
}

/* ── Controls ─────────────────────────────────────────────────────────────── */

.top-bar__controls {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.speed-group {
  display: flex;
  align-items: center;
  gap: 0.3rem;
}

.controls-label {
  font-size: 0.78rem;
  color: var(--text-muted, #8a7e6a);
  margin-right: 0.25rem;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.06em;
}

/* ── 印章风格按钮 ────────────────────────────────────────────────────────── */

.btn {
  border: 1px solid #c9b89633;
  cursor: pointer;
  font-size: 0.88rem;
  padding: 0.3rem 0.75rem;
  transition: all 0.2s;
  background-color: transparent;
  color: var(--text-secondary, #c9b896);
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.06em;
}

.btn:hover:not(:disabled) {
  border-color: var(--cinnabar, #c0392b);
  color: var(--cinnabar, #c0392b);
  background-color: #c0392b0a;
}

.btn:disabled {
  cursor: not-allowed;
  opacity: 0.35;
}

/* Speed button active state — 印章高亮 */
.btn--speed-active {
  background-color: transparent;
  border: 2px solid var(--cinnabar, #c0392b);
  color: var(--cinnabar, #c0392b);
  box-shadow: 0 0 8px rgba(192, 57, 43, 0.1);
}

.btn--speed-active:hover:not(:disabled) {
  background-color: #c0392b15;
  border-color: var(--cinnabar-deep, #a93226);
}

/* Pause / Resume button */
.btn--pause {
  min-width: 4rem;
  border-color: #c9b89644;
}

.btn--paused {
  border-color: var(--jade, #27ae60);
  color: var(--jade, #27ae60);
  background-color: transparent;
}

.btn--paused:hover {
  background-color: #27ae6012 !important;
  border-color: var(--jade, #27ae60);
}

/* Menu button — 古典纹样 */
.btn--menu {
  font-size: 1.1rem;
  padding: 0.3rem 0.55rem;
  border-color: #c9b89633;
  color: var(--text-muted, #8a7e6a);
}

.btn--menu:hover {
  color: var(--text-primary, #e8dcc8);
  border-color: #c9b89655;
  background-color: #c9b89608;
}

/* ── Menu dropdown (卷轴风格) ─────────────────────────────────────────────── */

.menu-container {
  position: relative;
}

.menu-dropdown {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 6px;
  background: linear-gradient(180deg, #1a1510 0%, #1e1812 50%, #1a1510 100%);
  border: 1px solid #c9b89622;
  min-width: 150px;
  box-shadow:
    0 4px 20px rgba(0, 0, 0, 0.5),
    inset 0 0 20px rgba(0, 0, 0, 0.15);
  z-index: 700;
  overflow: hidden;
}

.menu-item {
  display: block;
  width: 100%;
  padding: 8px 16px;
  background: none;
  border: none;
  color: var(--text-secondary, #c9b896);
  font-size: 0.85rem;
  text-align: left;
  cursor: pointer;
  font-family: 'Noto Serif SC', serif;
  transition: all 0.15s;
  letter-spacing: 0.03em;
}

.menu-item:hover {
  background-color: #c0392b12;
  color: var(--text-primary, #e8dcc8);
}

.menu-item--danger {
  color: #e74c3c;
}

.menu-item--danger:hover {
  background-color: #e74c3c15;
  color: #e74c3c;
}

.menu-divider {
  height: 1px;
  background: linear-gradient(90deg, transparent 10%, #c9b89618 50%, transparent 90%);
  margin: 4px 8px;
}

/* ── Confirm dialog (宣纸弹窗) ───────────────────────────────────────────── */

.confirm-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(5, 5, 8, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
}

.confirm-dialog {
  background: linear-gradient(180deg, #1a1510 0%, #221c14 50%, #1a1510 100%);
  border: 1px solid #e74c3c33;
  border-top: 2px solid #e74c3c55;
  padding: 1.5rem;
  max-width: 400px;
  width: 90%;
  box-shadow:
    0 0 40px rgba(0, 0, 0, 0.5),
    inset 0 0 25px rgba(0, 0, 0, 0.15);
  position: relative;
}

.confirm-dialog::after {
  content: '';
  position: absolute;
  inset: 6px;
  border: 1px solid #c9b89608;
  pointer-events: none;
}

.confirm-title {
  font-size: 1.2rem;
  color: #e74c3c;
  margin: 0 0 0.75rem;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.1em;
}

.confirm-desc {
  font-size: 0.88rem;
  color: var(--text-secondary, #c9b896);
  line-height: 1.7;
  margin: 0 0 1.25rem;
}

.confirm-actions {
  display: flex;
  gap: 0.75rem;
  justify-content: flex-end;
}

.confirm-btn {
  border: none;
  cursor: pointer;
  font-size: 0.88rem;
  padding: 0.45rem 1rem;
  transition: all 0.15s;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.06em;
}

.confirm-btn--cancel {
  background: transparent;
  border: 1px solid #c9b89633;
  color: var(--text-secondary, #c9b896);
}

.confirm-btn--cancel:hover {
  border-color: #c9b89655;
}

.confirm-btn--danger {
  background: transparent;
  border: 2px solid #e74c3c;
  color: #e74c3c;
}

.confirm-btn--danger:hover {
  background-color: #e74c3c15;
}
</style>
