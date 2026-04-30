<template>
  <div class="npc-panel">
    <!-- ── Panel header (fixed) ───────────────────────────────────────────── -->
    <div class="npc-panel__header">
      <h2 class="npc-panel__title">英雄录</h2>
      <div class="npc-panel__header-actions">
        <button
          class="npc-panel__add-btn"
          v-tooltip="'招募新人物'"
          @click="$emit('open-npc-creator')"
        >
          +
        </button>
        <button
          class="npc-panel__faction-btn"
          v-tooltip="'创建新门派'"
          @click="$emit('open-faction-creator')"
        >
          宗
        </button>
        <span class="npc-panel__count">{{ filteredNPCs.length }} / {{ allNPCs.length }}</span>
      </div>
    </div>

    <!-- ── Scrollable body ────────────────────────────────────────────────── -->
    <div class="npc-panel__body">
      <!-- ── Search input ────────────────────────────────────────────────── -->
      <div class="npc-panel__search">
        <input
          v-model="searchQuery"
          type="text"
          class="npc-panel__search-input"
          placeholder="以名寻人…"
          aria-label="搜索 NPC 姓名"
          v-tooltip="'按姓名搜索人物'"
        />
      </div>

      <!-- ── Filter controls ────────────────────────────────────────────── -->
      <div class="npc-panel__filters">
        <!-- Faction filter -->
        <select
          v-model="filterFactionId"
          class="npc-panel__select"
          v-tooltip="'按门派筛选人物'"
          aria-label="按门派筛选"
        >
          <option value="">诸派皆览</option>
          <option
            v-for="faction in factionOptions"
            :key="faction.id"
            :value="faction.id"
          >
            {{ faction.name }}
          </option>
          <option value="__wanderer__">散修</option>
        </select>

        <!-- Status filter -->
        <select
          v-model="filterStatus"
          class="npc-panel__select"
          v-tooltip="'按生死状态筛选人物'"
          aria-label="按状态筛选"
        >
          <option value="all">生死不论</option>
          <option value="alive">在世</option>
          <option value="deceased">已殁</option>
        </select>
      </div>

      <!-- ── Martial level range filter ─────────────────────────────────── -->
      <div class="npc-panel__level-filter">
        <span class="npc-panel__level-label">修为境界</span>
        <div class="npc-panel__level-inputs">
          <input
            v-model.number="filterLevelMin"
            type="number"
            class="npc-panel__level-input"
            min="1"
            max="10"
            aria-label="最低武功等级"
            placeholder="最低"
            v-tooltip="'最低修为境界'"
          />
          <span class="npc-panel__level-sep">—</span>
          <input
            v-model.number="filterLevelMax"
            type="number"
            class="npc-panel__level-input"
            min="1"
            max="10"
            aria-label="最高武功等级"
            placeholder="最高"
            v-tooltip="'最高修为境界'"
          />
        </div>
      </div>

      <!-- ── NPC list ────────────────────────────────────────────────────── -->
      <ul class="npc-list" role="list">
      <li
        v-for="npc in filteredNPCs"
        :key="npc.id"
        class="npc-list__item"
        :class="{ 'npc-list__item--deceased': npc.status === 'deceased' }"
        @click="openProfile(npc)"
        role="button"
        tabindex="0"
        :aria-label="`查看 ${npc.name} 的档案`"
        @keydown.enter="openProfile(npc)"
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
        <div class="npc-item__content">
          <div class="npc-item__main">
            <span class="npc-item__name">{{ npc.name }}</span>
            <span
              class="npc-item__status"
              :class="npc.status === 'alive' ? 'npc-item__status--alive' : 'npc-item__status--deceased'"
            >
              {{ npc.status === 'alive' ? '在世' : '已殁' }}
            </span>
          </div>
          <div class="npc-item__meta">
            <span class="npc-item__faction">{{ npcFactionName(npc) }}</span>
            <span class="npc-item__level">第 {{ npc.martialLevel }} 层</span>
          </div>
        </div>
      </li>
      <li v-if="filteredNPCs.length === 0" class="npc-list__empty">
        未寻得此人
      </li>
    </ul>
    </div><!-- end scrollable body -->

    <!-- ── NPC Profile modal ───────────────────────────────────────────────── -->
    <NPCProfile
      :npc="selectedNPC"
      @close="selectedNPC = null"
      @open-intervention="handleOpenIntervention"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useGameStore } from '../store/gameStore'
import type { NPC } from '../types'
import AvatarGenerator from './AvatarGenerator.vue'
import NPCProfile from './NPCProfile.vue'

// ─── Store ───────────────────────────────────────────────────────────────────

const store = useGameStore()

// ─── Emits ───────────────────────────────────────────────────────────────────

const emit = defineEmits<{
  'open-intervention': [npcId: string]
  'open-faction-creator': []
  'open-npc-creator': []
}>()

// ─── Local state ─────────────────────────────────────────────────────────────

const searchQuery = ref('')
const filterFactionId = ref('')
const filterStatus = ref<'all' | 'alive' | 'deceased'>('all')
const filterLevelMin = ref<number | null>(null)
const filterLevelMax = ref<number | null>(null)
const selectedNPC = ref<NPC | null>(null)

// ─── Computed: all NPCs ───────────────────────────────────────────────────────

const allNPCs = computed((): NPC[] => {
  if (!store.worldState) return []
  return Object.values(store.worldState.npcs)
})

// ─── Computed: faction options for dropdown ───────────────────────────────────

const factionOptions = computed(() => {
  if (!store.worldState) return []
  return Object.values(store.worldState.factions).filter((f) => f.status !== 'dissolved')
})

// ─── Computed: filtered NPC list ─────────────────────────────────────────────

const filteredNPCs = computed((): NPC[] => {
  let result = allNPCs.value

  // Search by name (case-insensitive substring)
  const query = searchQuery.value.trim().toLowerCase()
  if (query) {
    result = result.filter((npc) => npc.name.toLowerCase().includes(query))
  }

  // Filter by faction
  if (filterFactionId.value) {
    if (filterFactionId.value === '__wanderer__') {
      result = result.filter((npc) => npc.factionId === null)
    } else {
      result = result.filter((npc) => npc.factionId === filterFactionId.value)
    }
  }

  // Filter by status
  if (filterStatus.value !== 'all') {
    result = result.filter((npc) => npc.status === filterStatus.value)
  }

  // Filter by martial level min
  const minLevel = filterLevelMin.value
  if (minLevel !== null && !isNaN(minLevel)) {
    result = result.filter((npc) => npc.martialLevel >= minLevel)
  }

  // Filter by martial level max
  const maxLevel = filterLevelMax.value
  if (maxLevel !== null && !isNaN(maxLevel)) {
    result = result.filter((npc) => npc.martialLevel <= maxLevel)
  }

  return result
})

// ─── Helpers ─────────────────────────────────────────────────────────────────

function npcFactionName(npc: NPC): string {
  if (!npc.factionId || !store.worldState) return '散修'
  const faction = store.worldState.factions[npc.factionId]
  return faction ? faction.name : '散修'
}

// ─── Event handlers ───────────────────────────────────────────────────────────

function openProfile(npc: NPC): void {
  selectedNPC.value = npc
}

function handleOpenIntervention(npcId: string): void {
  selectedNPC.value = null
  emit('open-intervention', npcId)
}
</script>

<style scoped>
/* ── Root ─────────────────────────────────────────────────────────────────── */

.npc-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background-color: #0f0d0a;
  color: var(--text-primary, #e8dcc8);
  font-family: 'Noto Serif SC', 'SimSun', serif;
  overflow: hidden;
}

/* ── Scrollable body ──────────────────────────────────────────────────────── */

.npc-panel__body {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* ── Header ───────────────────────────────────────────────────────────────── */

.npc-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px 8px;
  border-bottom: 1px solid #c9b89612;
  flex-shrink: 0;
}

.npc-panel__title {
  font-size: 0.92rem;
  margin: 0;
  letter-spacing: 0.1em;
  color: var(--text-primary, #e8dcc8);
  font-family: 'Ma Shan Zheng', serif;
}

.npc-panel__count {
  font-size: 0.72rem;
  color: var(--text-muted, #8a7e6a);
}

/* ── Search (竹简风格) ────────────────────────────────────────────────────── */

.npc-panel__search {
  padding: 8px 10px 4px;
}

.npc-panel__search-input {
  width: 100%;
  background-color: #141210;
  border: 1px solid #c9b89622;
  color: var(--text-primary, #e8dcc8);
  font-size: 0.8rem;
  padding: 5px 10px;
  outline: none;
  font-family: 'Noto Serif SC', serif;
  box-sizing: border-box;
  transition: border-color 0.2s;
}

.npc-panel__search-input::placeholder {
  color: var(--text-faint, #5a5248);
}

.npc-panel__search-input:focus {
  border-color: var(--cinnabar, #c0392b);
}

/* ── Filters ──────────────────────────────────────────────────────────────── */

.npc-panel__filters {
  display: flex;
  gap: 6px;
  padding: 4px 10px;
}

.npc-panel__select {
  flex: 1;
  background-color: #141210;
  border: 1px solid #c9b89622;
  color: var(--text-secondary, #c9b896);
  font-size: 0.75rem;
  padding: 4px 6px;
  outline: none;
  font-family: 'Noto Serif SC', serif;
  cursor: pointer;
  transition: border-color 0.2s;
}

.npc-panel__select:focus {
  border-color: var(--cinnabar, #c0392b);
}

/* ── Level filter ─────────────────────────────────────────────────────────── */

.npc-panel__level-filter {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 10px 6px;
}

.npc-panel__level-label {
  font-size: 0.72rem;
  color: var(--text-muted, #8a7e6a);
  white-space: nowrap;
}

.npc-panel__level-inputs {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
}

.npc-panel__level-input {
  width: 48px;
  background-color: #141210;
  border: 1px solid #c9b89622;
  color: var(--text-primary, #e8dcc8);
  font-size: 0.75rem;
  padding: 3px 6px;
  outline: none;
  font-family: 'Noto Serif SC', serif;
  text-align: center;
  transition: border-color 0.2s;
}

.npc-panel__level-input:focus {
  border-color: var(--cinnabar, #c0392b);
}

.npc-panel__level-sep {
  font-size: 0.75rem;
  color: var(--text-faint, #5a5248);
}

/* ── NPC list ─────────────────────────────────────────────────────────────── */

.npc-list {
  list-style: none;
  margin: 0;
  padding: 0;
  flex: 1;
  overflow-y: auto;
}

.npc-list__item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  border-bottom: 1px solid #c9b89608;
  cursor: pointer;
  transition: all 0.15s;
  position: relative;
}

.npc-list__item:hover {
  background-color: #c9b89608;
}

.npc-list__item:focus {
  outline: none;
  background-color: #c9b89608;
  box-shadow: inset 2px 0 0 var(--cinnabar, #c0392b);
}

.npc-list__item--deceased {
  opacity: 0.45;
  filter: saturate(0.3);
}

.npc-item__content {
  flex: 1;
  min-width: 0;
}

.npc-item__main {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2px;
}

.npc-item__name {
  font-size: 0.875rem;
  color: var(--text-primary, #e8dcc8);
  letter-spacing: 0.04em;
}

/* 印章风格状态标签 */
.npc-item__status {
  font-size: 0.65rem;
  padding: 1px 6px;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.04em;
}

.npc-item__status--alive {
  background-color: transparent;
  color: var(--jade, #27ae60);
  border: 1px solid #27ae6044;
}

.npc-item__status--deceased {
  background-color: transparent;
  color: #e57373;
  border: 1px solid #c0392b44;
}

.npc-item__meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.npc-item__faction {
  font-size: 0.72rem;
  color: var(--text-muted, #8a7e6a);
}

.npc-item__level {
  font-size: 0.72rem;
  color: var(--cinnabar, #c0392b);
  opacity: 0.7;
}

.npc-list__empty {
  padding: 24px 14px;
  font-size: 0.82rem;
  color: var(--text-faint, #5a5248);
  text-align: center;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.08em;
}

/* ── Header actions (印章按钮) ────────────────────────────────────────────── */

.npc-panel__header-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.npc-panel__add-btn {
  width: 24px;
  height: 24px;
  border: 1px solid var(--cinnabar, #c0392b);
  background: transparent;
  color: var(--cinnabar, #c0392b);
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  line-height: 1;
  padding: 0;
}

.npc-panel__add-btn:hover {
  background-color: #c0392b18;
  box-shadow: 0 0 6px rgba(192, 57, 43, 0.15);
}

.npc-panel__faction-btn {
  width: 24px;
  height: 24px;
  border: 1px solid var(--indigo, #2c3e50);
  background: transparent;
  color: var(--indigo, #2c3e50);
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  line-height: 1;
  padding: 0;
  font-family: 'Ma Shan Zheng', serif;
}

.npc-panel__faction-btn:hover {
  background-color: #2c3e5018;
}
</style>
