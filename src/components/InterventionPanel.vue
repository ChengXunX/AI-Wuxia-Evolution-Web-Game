<template>
  <!-- 干预面板：NPC 指令 + 事件干预 + 干预历史 -->
  <div class="intervention-panel">
    <div class="intervention-panel__header">
      <h3 class="intervention-panel__title">暗中布局</h3>
      <!-- 13.3: Remaining interventions display -->
      <span class="intervention-panel__remaining" aria-label="本月剩余干预次数">
        本月余 {{ remainingInterventions }} 次出手
      </span>
    </div>

    <!-- Tab toggle: NPC command / Event intervention / History -->
    <div class="intervention-panel__tabs" role="tablist">
      <button
        class="intervention-panel__tab"
        :class="{ 'intervention-panel__tab--active': activeTab === 'npc' }"
        role="tab"
        :aria-selected="activeTab === 'npc'"
        @click="activeTab = 'npc'"
      >
        下达密令
      </button>
      <button
        class="intervention-panel__tab"
        :class="{ 'intervention-panel__tab--active': activeTab === 'event' }"
        role="tab"
        :aria-selected="activeTab === 'event'"
        @click="activeTab = 'event'"
      >
        搅动风云
      </button>
      <button
        class="intervention-panel__tab"
        :class="{ 'intervention-panel__tab--active': activeTab === 'history' }"
        role="tab"
        :aria-selected="activeTab === 'history'"
        @click="activeTab = 'history'"
      >
        布局往事
      </button>
    </div>

    <!-- 13.1: NPC Command Tab -->
    <div v-if="activeTab === 'npc'" class="intervention-panel__content">
      <!-- NPC selector with search -->
      <div class="form-group">
        <label class="form-label">目标人物</label>
        <div class="npc-search-wrapper">
          <div class="npc-search-input-row">
            <input
              v-model="npcSearchQuery"
              type="text"
              class="npc-search-input"
              placeholder="以名寻人…"
              @focus="showDropdown = true"
              @input="showDropdown = true"
              v-tooltip="'输入姓名搜索目标人物'"
            />
            <button
              class="npc-advanced-btn"
              @click="showNPCSelector = true"
              v-tooltip="'打开详细人物选择器'"
            >
              ☰
            </button>
          </div>
          <!-- Dropdown with filtered NPCs -->
          <div v-if="showDropdown && npcSearchQuery.trim()" class="npc-search-dropdown">
            <div
              v-for="npc in searchResults"
              :key="npc.id"
              class="npc-dropdown-item"
              :class="{ 'npc-dropdown-item--selected': npc.id === selectedNpcId }"
              @mousedown.prevent="selectNPC(npc)"
            >
              <AvatarGenerator
                :name="npc.name"
                type="npc"
                size="sm"
                :faction-id="npc.factionId"
                :faction-name="npcFactionName(npc)"
                :martial-level="npc.martialLevel"
                :status="npc.status"
              />
              <div class="npc-dropdown-item__info">
                <span class="npc-dropdown-item__name">{{ npc.name }}</span>
                <span class="npc-dropdown-item__meta">
                  {{ npcFactionName(npc) }} · 第{{ npc.martialLevel }}层
                </span>
              </div>
            </div>
            <div v-if="searchResults.length === 0" class="npc-dropdown-empty">
              未寻得此人
            </div>
          </div>
        </div>
        <!-- Selected NPC display -->
        <div v-if="selectedNPC" class="npc-selected-display">
          <AvatarGenerator
            :name="selectedNPC.name"
            type="npc"
            size="sm"
            :faction-id="selectedNPC.factionId"
            :faction-name="npcFactionName(selectedNPC)"
            :martial-level="selectedNPC.martialLevel"
            :status="selectedNPC.status"
          />
          <span class="npc-selected-name">{{ selectedNPC.name }}</span>
          <span class="npc-selected-meta">{{ npcFactionName(selectedNPC) }} · 第{{ selectedNPC.martialLevel }}层</span>
          <button class="npc-selected-clear" @click="clearSelection" title="清除选择" v-tooltip="'清除已选目标'">✕</button>
        </div>
      </div>

      <!-- NPC Selector popup -->
      <NPCSelector
        :visible="showNPCSelector"
        :selected-id="selectedNpcId"
        @select="handleNPCSelectorSelect"
        @cancel="showNPCSelector = false"
      />

      <!-- Command text input -->
      <div class="form-group">
        <label class="form-label" for="npc-command">密令内容（限二百字）</label>
        <textarea
          id="npc-command"
          v-model="npcCommand"
          class="form-textarea"
          placeholder="写下你的密令…"
          :maxlength="200"
          rows="4"
          aria-label="NPC 指令文本"
        ></textarea>
        <!-- 13.1: Real-time character count -->
        <span
          class="form-char-count"
          :class="{ 'form-char-count--limit': npcCommand.length >= 200 }"
        >
          {{ npcCommand.length }} / 200
        </span>
      </div>

      <!-- Submit button -->
      <button
        class="btn-submit"
        :disabled="!canSubmitNpcCommand"
        @click="submitNpcCommand"
        v-tooltip="'向目标人物发送秘密指令'"
        aria-label="发送 NPC 指令"
      >
        传令
      </button>

      <!-- Submission feedback -->
      <Transition name="fade">
        <div v-if="submissionFeedback" class="intervention-panel__feedback">
          {{ submissionFeedback }}
        </div>
      </Transition>

      <!-- 13.4: Exhausted notice -->
      <div v-if="remainingInterventions === 0" class="intervention-panel__exhausted">
        本月出手次数已尽，来月再图。
      </div>
    </div>

    <!-- 13.2: Event Intervention Tab -->
    <div v-if="activeTab === 'event'" class="intervention-panel__content">
      <div class="form-group">
        <label class="form-label" for="event-prompt">风云指引</label>
        <textarea
          id="event-prompt"
          v-model="eventPrompt"
          class="form-textarea"
          placeholder="写下你想搅动的风云…"
          :maxlength="200"
          rows="4"
          aria-label="事件干预文本"
        ></textarea>
        <!-- 13.2: Real-time character count -->
        <span
          class="form-char-count"
          :class="{ 'form-char-count--limit': eventPrompt.length >= 200 }"
        >
          {{ eventPrompt.length }} / 200
        </span>
      </div>

      <!-- Submit button -->
      <button
        class="btn-submit"
        :disabled="!canSubmitEventIntervention"
        @click="submitEventIntervention"
        v-tooltip="'搅动风云，影响江湖事件走向'"
        aria-label="提交事件干预"
      >
        出手
      </button>

      <!-- Submission feedback -->
      <Transition name="fade">
        <div v-if="submissionFeedback" class="intervention-panel__feedback">
          {{ submissionFeedback }}
        </div>
      </Transition>

      <!-- 13.4: Exhausted notice -->
      <div v-if="remainingInterventions === 0" class="intervention-panel__exhausted">
        本月出手次数已尽，来月再图。
      </div>
    </div>

    <!-- 13.5: Intervention History Tab -->
    <div v-if="activeTab === 'history'" class="intervention-panel__content">
      <ul v-if="interventionHistory.length > 0" class="history-list" role="list">
        <li
          v-for="item in interventionHistory"
          :key="item.id"
          class="history-item"
        >
          <div class="history-item__meta">
            <span class="history-item__month">第 {{ item.month }} 月布局</span>
            <span class="history-item__type">
              {{ item.type === 'npc_command' ? '密令' : '搅局' }}
            </span>
            <span class="history-item__badge">第 {{ item.appliedMonth }} 月生效</span>
          </div>
          <div v-if="item.targetNpcId" class="history-item__target">
            目标：{{ npcNameById(item.targetNpcId) }}
          </div>
          <div class="history-item__content">{{ item.content }}</div>
        </li>
      </ul>
      <div v-else class="history-list__empty">
        尚无布局痕迹
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useGameStore } from '../store/gameStore'
import { InterventionManager } from '../engine/InterventionManager'
import type { NPC } from '../types'
import AvatarGenerator from './AvatarGenerator.vue'
import NPCSelector from './NPCSelector.vue'

// ─── Props ────────────────────────────────────────────────────────────────────

const props = defineProps<{
  /** Pre-selected NPC ID (from NPCProfile quick intervention) */
  preSelectedNpcId?: string | null
}>()

// ─── Store & Manager ─────────────────────────────────────────────────────────

const store = useGameStore()
const interventionManager = new InterventionManager(store)

// ─── Local state ─────────────────────────────────────────────────────────────

const activeTab = ref<'npc' | 'event' | 'history'>('npc')
const selectedNpcId = ref(props.preSelectedNpcId ?? '')
const npcCommand = ref('')
const eventPrompt = ref('')
const submissionFeedback = ref('')
const npcSearchQuery = ref('')
const showDropdown = ref(false)
const showNPCSelector = ref(false)

// ─── Computed ────────────────────────────────────────────────────────────────

const currentMonth = computed(() => store.worldState?.currentMonth ?? 1)

const remainingInterventions = computed(() =>
  interventionManager.getRemainingInterventions(currentMonth.value)
)

const aliveNpcs = computed((): NPC[] => {
  if (!store.worldState) return []
  return Object.values(store.worldState.npcs).filter((npc) => npc.status === 'alive')
})

const searchResults = computed((): NPC[] => {
  const query = npcSearchQuery.value.trim().toLowerCase()
  if (!query) return []
  return aliveNpcs.value.filter(npc => {
    const nameMatch = npc.name.toLowerCase().includes(query)
    const factionName = npcFactionName(npc).toLowerCase()
    return nameMatch || factionName.includes(query)
  }).slice(0, 8)
})

const selectedNPC = computed(() => {
  if (!selectedNpcId.value || !store.worldState) return null
  return store.worldState.npcs[selectedNpcId.value] ?? null
})

const canSubmitNpcCommand = computed(() => {
  return (
    selectedNpcId.value !== '' &&
    npcCommand.value.trim().length > 0 &&
    npcCommand.value.length <= 200 &&
    remainingInterventions.value > 0
  )
})

const canSubmitEventIntervention = computed(() => {
  return (
    eventPrompt.value.trim().length > 0 &&
    eventPrompt.value.length <= 200 &&
    remainingInterventions.value > 0
  )
})

const interventionHistory = computed(() => {
  return [...interventionManager.getInterventionHistory()].sort((a, b) => b.month - a.month)
})

// ─── Watchers ────────────────────────────────────────────────────────────────

// Sync pre-selected NPC
watch(() => props.preSelectedNpcId, (id) => {
  if (id) selectedNpcId.value = id
})

// ─── Helpers ─────────────────────────────────────────────────────────────────

function npcFactionName(npc: NPC): string {
  if (!npc.factionId || !store.worldState) return '散修'
  return store.worldState.factions[npc.factionId]?.name ?? '散修'
}

function npcNameById(npcId: string): string {
  if (!store.worldState) return npcId
  return store.worldState.npcs[npcId]?.name ?? npcId
}

// ─── Actions ─────────────────────────────────────────────────────────────────

function selectNPC(npc: NPC): void {
  selectedNpcId.value = npc.id
  npcSearchQuery.value = npc.name
  showDropdown.value = false
}

function clearSelection(): void {
  selectedNpcId.value = ''
  npcSearchQuery.value = ''
}

function handleNPCSelectorSelect(npc: NPC): void {
  selectedNpcId.value = npc.id
  npcSearchQuery.value = npc.name
  showNPCSelector.value = false
}

function submitNpcCommand(): void {
  if (!canSubmitNpcCommand.value) return
  interventionManager.sendNPCCommand(selectedNpcId.value, npcCommand.value.trim())
  npcCommand.value = ''
  submissionFeedback.value = '密令已送出，下月生效。'
  setTimeout(() => { submissionFeedback.value = '' }, 4000)
}

function submitEventIntervention(): void {
  if (!canSubmitEventIntervention.value) return
  interventionManager.submitEventIntervention(eventPrompt.value.trim())
  eventPrompt.value = ''
  submissionFeedback.value = '布局已定，下月生效。'
  setTimeout(() => { submissionFeedback.value = '' }, 4000)
}

// Close dropdown when clicking outside
function handleClickOutside(e: MouseEvent): void {
  const target = e.target as HTMLElement
  if (!target.closest('.npc-search-wrapper')) {
    showDropdown.value = false
  }
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
})
</script>

<style scoped>
/* ── Root ─────────────────────────────────────────────────────────────────── */

.intervention-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background-color: #0f0d0a;
  color: var(--text-primary, #e8dcc8);
  font-family: 'Noto Serif SC', 'SimSun', serif;
  overflow: hidden;
}

/* ── Header ───────────────────────────────────────────────────────────────── */

.intervention-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-bottom: 1px solid #f5e6c811;
  flex-shrink: 0;
}

.intervention-panel__title {
  font-size: 0.92rem;
  font-family: 'Ma Shan Zheng', serif;
  color: var(--cinnabar, #c0392b);
  margin: 0;
  letter-spacing: 0.1em;
}

.intervention-panel__remaining {
  font-size: 0.72rem;
  color: var(--text-muted, #8a7e6a);
  padding: 2px 8px;
  border: 1px solid #c9b89622;
}

/* ── Tabs ─────────────────────────────────────────────────────────────────── */

.intervention-panel__tabs {
  display: flex;
  gap: 0;
  padding: 0 14px;
  border-bottom: 1px solid #f5e6c811;
  flex-shrink: 0;
}

.intervention-panel__tab {
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  color: var(--text-muted, #8a7e6a);
  font-size: 0.78rem;
  padding: 8px 12px;
  cursor: pointer;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.06em;
  transition: all 0.2s;
}

.intervention-panel__tab:hover {
  color: var(--text-secondary, #c9b896);
}

.intervention-panel__tab--active {
  color: var(--cinnabar, #c0392b);
  border-bottom-color: var(--cinnabar, #c0392b);
}

/* ── Content ──────────────────────────────────────────────────────────────── */

.intervention-panel__content {
  flex: 1;
  overflow-y: auto;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* ── Form elements ────────────────────────────────────────────────────────── */

.form-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.form-label {
  font-size: 0.75rem;
  color: #f5e6c8aa;
  letter-spacing: 0.04em;
}

.form-select {
  width: 100%;
  background-color: #141210;
  border: 1px solid #c9b89622;
  color: var(--text-primary, #e8dcc8);
  font-size: 0.8rem;
  padding: 6px 10px;
  outline: none;
  font-family: 'Noto Serif SC', serif;
  box-sizing: border-box;
  transition: border-color 0.2s;
  cursor: pointer;
}

.form-select:focus {
  border-color: var(--cinnabar, #c0392b);
}

.form-textarea {
  width: 100%;
  background-color: #141210;
  border: 1px solid #c9b89622;
  color: var(--text-primary, #e8dcc8);
  font-size: 0.8rem;
  padding: 8px 10px;
  outline: none;
  font-family: 'Noto Serif SC', serif;
  box-sizing: border-box;
  resize: vertical;
  min-height: 80px;
  line-height: 1.6;
  transition: border-color 0.2s;
}

.form-textarea::placeholder {
  color: var(--text-faint, #5a5248);
}

.form-textarea:focus {
  border-color: var(--cinnabar, #c0392b);
}

.form-char-count {
  font-size: 0.7rem;
  color: #f5e6c855;
  text-align: right;
}

.form-char-count--limit {
  color: #c0392b;
}

/* ── Submit button ────────────────────────────────────────────────────────── */

.btn-submit {
  background: transparent;
  border: 1px solid var(--cinnabar, #c0392b);
  color: var(--cinnabar, #c0392b);
  font-size: 0.82rem;
  padding: 7px 16px;
  cursor: pointer;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.08em;
  transition: all 0.2s;
  align-self: flex-end;
}

.btn-submit:hover:not(:disabled) {
  background-color: #c0392b18;
}

.btn-submit:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* ── Exhausted notice ─────────────────────────────────────────────────────── */

.intervention-panel__exhausted {
  font-size: 0.78rem;
  color: var(--cinnabar, #c0392b);
  padding: 8px 10px;
  border: 1px solid #c0392b33;
  text-align: center;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.06em;
}

/* ── Submission feedback ─────────────────────────────────────────────────── */

.intervention-panel__feedback {
  font-size: 0.78rem;
  color: var(--jade, #27ae60);
  padding: 6px 10px;
  border: 1px solid #27ae6033;
  text-align: center;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.06em;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* ── History list ─────────────────────────────────────────────────────────── */

.history-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.history-item {
  padding: 8px 0;
  border-bottom: 1px solid #f5e6c808;
}

.history-item__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}

.history-item__month {
  font-size: 0.7rem;
  color: #f5e6c855;
}

.history-item__type {
  font-size: 0.7rem;
  color: #f5e6c877;
}

.history-item__badge {
  font-size: 0.65rem;
  padding: 1px 6px;
  background-color: #7d1a1a;
  color: #f5e6c8cc;
  border: 1px solid #c0392b66;
  border-radius: 8px;
}

.history-item__target {
  font-size: 0.75rem;
  color: #f5e6c8aa;
  margin-bottom: 2px;
}

.history-item__content {
  font-size: 0.8rem;
  color: #f5e6c8;
  line-height: 1.5;
}

.history-list__empty {
  font-size: 0.82rem;
  color: #f5e6c844;
  text-align: center;
  padding: 24px 0;
}

/* ── NPC search with avatar ──────────────────────────────────────────────── */

.npc-search-wrapper {
  position: relative;
}

.npc-search-input-row {
  display: flex;
  gap: 6px;
}

.npc-search-input {
  flex: 1;
  background-color: #1e2535;
  border: 1px solid #f5e6c822;
  border-radius: 4px;
  color: #f5e6c8;
  font-size: 0.8rem;
  padding: 6px 10px;
  outline: none;
  font-family: inherit;
  box-sizing: border-box;
  transition: border-color 0.15s;
}

.npc-search-input::placeholder {
  color: #f5e6c844;
}

.npc-search-input:focus {
  border-color: #c0392b66;
}

.npc-advanced-btn {
  background-color: #1e2535;
  border: 1px solid #f5e6c822;
  border-radius: 4px;
  color: #f5e6c8aa;
  font-size: 0.9rem;
  padding: 0 8px;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s;
}

.npc-advanced-btn:hover {
  border-color: #c0392b66;
  color: #f5e6c8;
}

.npc-search-dropdown {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  margin-top: 4px;
  background-color: #1a1a2e;
  border: 1px solid #f5e6c822;
  border-radius: 6px;
  max-height: 240px;
  overflow-y: auto;
  z-index: 100;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
}

.npc-dropdown-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  cursor: pointer;
  transition: background-color 0.12s;
}

.npc-dropdown-item:hover {
  background-color: #f5e6c808;
}

.npc-dropdown-item--selected {
  background-color: #c0392b22;
  border-left: 3px solid #c0392b;
}

.npc-dropdown-item__info {
  flex: 1;
  min-width: 0;
}

.npc-dropdown-item__name {
  display: block;
  font-size: 0.8rem;
  color: #f5e6c8;
}

.npc-dropdown-item__meta {
  display: block;
  font-size: 0.7rem;
  color: #f5e6c855;
}

.npc-dropdown-empty {
  padding: 12px;
  text-align: center;
  font-size: 0.78rem;
  color: #f5e6c844;
}

.npc-selected-display {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  padding: 6px 8px;
  background-color: #0f346033;
  border: 1px solid #c0392b44;
  border-radius: 4px;
}

.npc-selected-name {
  font-size: 0.8rem;
  color: #f5e6c8;
  font-weight: 600;
}

.npc-selected-meta {
  font-size: 0.7rem;
  color: #f5e6c866;
  flex: 1;
}

.npc-selected-clear {
  background: none;
  border: none;
  color: #f5e6c855;
  font-size: 0.75rem;
  cursor: pointer;
  padding: 2px 4px;
  border-radius: 3px;
  transition: color 0.15s;
}

.npc-selected-clear:hover {
  color: #c0392b;
}
</style>
