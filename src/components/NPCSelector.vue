<template>
  <Teleport to="body">
    <div v-if="visible" class="npc-selector-overlay" @click.self="handleCancel">
      <div class="npc-selector">
        <!-- 头部 -->
        <div class="npc-selector__header">
          <h3 class="npc-selector__title">选择 NPC</h3>
          <button class="npc-selector__close" @click="handleCancel" aria-label="关闭" v-tooltip="'关闭人物选择器'">✕</button>
        </div>

        <!-- 搜索区域 -->
        <div class="npc-selector__search">
          <input
            v-model="searchQuery"
            type="text"
            class="npc-selector__search-input"
            placeholder="搜索姓名或门派…"
            autofocus
          />
        </div>

        <!-- 筛选条件 -->
        <div class="npc-selector__filters">
          <select v-model="filterFactionId" class="npc-selector__select">
            <option value="">全部门派</option>
            <option v-for="faction in factionOptions" :key="faction.id" :value="faction.id">
              {{ faction.name }}
            </option>
            <option value="__wanderer__">散修</option>
          </select>

          <select v-model="filterStatus" class="npc-selector__select">
            <option value="all">全部状态</option>
            <option value="alive">存活</option>
            <option value="deceased">已故</option>
          </select>
        </div>

        <!-- NPC列表 -->
        <div class="npc-selector__list">
          <div
            v-for="npc in filteredNPCs"
            :key="npc.id"
            class="npc-selector__item"
            :class="{ 'npc-selector__item--selected': npc.id === selectedId }"
            @click="handleSelect(npc)"
          >
            <AvatarGenerator
              :name="npc.name"
              type="npc"
              size="md"
              :faction-id="npc.factionId"
              :faction-name="npcFactionName(npc)"
              :martial-level="npc.martialLevel"
              :status="npc.status"
            />
            <div class="npc-selector__item-info">
              <span class="npc-selector__item-name">{{ npc.name }}</span>
              <span class="npc-selector__item-meta">
                {{ npcFactionName(npc) }} · 第{{ npc.martialLevel }}层
              </span>
            </div>
            <span
              class="npc-selector__item-status"
              :class="npc.status === 'alive' ? 'status--alive' : 'status--deceased'"
            >
              {{ npc.status === 'alive' ? '存活' : '已故' }}
            </span>
          </div>

          <div v-if="filteredNPCs.length === 0" class="npc-selector__empty">
            未找到匹配的 NPC
          </div>
        </div>

        <!-- 底部 -->
        <div class="npc-selector__footer">
          <span class="npc-selector__count">
            共 {{ filteredNPCs.length }} 位 NPC
          </span>
          <button class="npc-selector__btn npc-selector__btn--cancel" @click="handleCancel" v-tooltip="'取消选择'">
            取消
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useGameStore } from '../store/gameStore'
import type { NPC } from '../types'
import AvatarGenerator from './AvatarGenerator.vue'

// ─── Props & Emits ───────────────────────────────────────────────────────────

const props = defineProps<{
  visible: boolean
  /** 预选的NPC ID */
  selectedId?: string | null
}>()

const emit = defineEmits<{
  'select': [npc: NPC]
  'cancel': []
}>()

// ─── Store ───────────────────────────────────────────────────────────────────

const store = useGameStore()

// ─── Local state ─────────────────────────────────────────────────────────────

const searchQuery = ref('')
const filterFactionId = ref('')
const filterStatus = ref<'all' | 'alive' | 'deceased'>('all')

// ─── Computed ────────────────────────────────────────────────────────────────

const allNPCs = computed((): NPC[] => {
  if (!store.worldState) return []
  return Object.values(store.worldState.npcs)
})

const factionOptions = computed(() => {
  if (!store.worldState) return []
  return Object.values(store.worldState.factions).filter(f => f.status !== 'dissolved')
})

const filteredNPCs = computed((): NPC[] => {
  let result = allNPCs.value

  // 搜索过滤
  const query = searchQuery.value.trim().toLowerCase()
  if (query) {
    result = result.filter(npc => {
      const nameMatch = npc.name.toLowerCase().includes(query)
      const factionName = npcFactionName(npc).toLowerCase()
      const factionMatch = factionName.includes(query)
      return nameMatch || factionMatch
    })
  }

  // 门派过滤
  if (filterFactionId.value) {
    if (filterFactionId.value === '__wanderer__') {
      result = result.filter(npc => npc.factionId === null)
    } else {
      result = result.filter(npc => npc.factionId === filterFactionId.value)
    }
  }

  // 状态过滤
  if (filterStatus.value !== 'all') {
    result = result.filter(npc => npc.status === filterStatus.value)
  }

  return result
})

// ─── Helpers ─────────────────────────────────────────────────────────────────

function npcFactionName(npc: NPC): string {
  if (!npc.factionId || !store.worldState) return '散修'
  return store.worldState.factions[npc.factionId]?.name ?? '散修'
}

// ─── Handlers ────────────────────────────────────────────────────────────────

function handleSelect(npc: NPC) {
  emit('select', npc)
}

function handleCancel() {
  emit('cancel')
}
</script>

<style scoped>
.npc-selector-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.75);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1500;
}

.npc-selector {
  background: linear-gradient(180deg, #1a1510 0%, #1e1812 50%, #1a1510 100%);
  border: 1px solid #c9b89622;
  width: 90%;
  max-width: 480px;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  box-shadow:
    0 8px 48px rgba(0, 0, 0, 0.6),
    inset 0 0 20px rgba(0, 0, 0, 0.1);
  overflow: hidden;
}

.npc-selector__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid #c9b89612;
  flex-shrink: 0;
}

.npc-selector__title {
  font-size: 1.1rem;
  color: var(--text-primary, #e8dcc8);
  margin: 0;
  letter-spacing: 0.08em;
  font-family: 'Ma Shan Zheng', serif;
}

.npc-selector__close {
  background: none;
  border: none;
  color: var(--text-faint, #5a5248);
  font-size: 1rem;
  cursor: pointer;
  padding: 4px 8px;
  transition: color 0.15s;
}

.npc-selector__close:hover {
  color: var(--cinnabar, #c0392b);
}

.npc-selector__search {
  padding: 0.75rem 1.25rem;
  flex-shrink: 0;
}

.npc-selector__search-input {
  width: 100%;
  background-color: #0a0a0f;
  border: 1px solid #c9b89622;
  color: var(--text-primary, #e8dcc8);
  font-size: 0.9rem;
  padding: 0.6rem 0.8rem;
  outline: none;
  transition: border-color 0.2s;
  font-family: 'Noto Serif SC', serif;
}

.npc-selector__search-input::placeholder {
  color: var(--text-faint, #5a5248);
}

.npc-selector__search-input:focus {
  border-color: var(--cinnabar, #c0392b);
}

.npc-selector__filters {
  display: flex;
  gap: 0.5rem;
  padding: 0 1.25rem 0.75rem;
  flex-shrink: 0;
}

.npc-selector__select {
  flex: 1;
  background-color: #0a0a0f;
  border: 1px solid #c9b89622;
  color: var(--text-secondary, #c9b896);
  font-size: 0.8rem;
  padding: 0.4rem 0.5rem;
  outline: none;
  cursor: pointer;
}

.npc-selector__select:focus {
  border-color: var(--cinnabar, #c0392b);
}

.npc-selector__list {
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}

.npc-selector__item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.6rem 1.25rem;
  cursor: pointer;
  transition: all 0.15s;
}

.npc-selector__item:hover {
  background-color: #c9b89608;
}

.npc-selector__item--selected {
  background-color: #c0392b12;
  border-left: 3px solid var(--cinnabar, #c0392b);
}

.npc-selector__item-info {
  flex: 1;
  min-width: 0;
}

.npc-selector__item-name {
  display: block;
  font-size: 0.9rem;
  color: var(--text-primary, #e8dcc8);
  letter-spacing: 0.03em;
}

.npc-selector__item-meta {
  display: block;
  font-size: 0.75rem;
  color: var(--text-muted, #8a7e6a);
  margin-top: 2px;
}

.npc-selector__item-status {
  font-size: 0.7rem;
  padding: 2px 6px;
  flex-shrink: 0;
}

.status--alive {
  background-color: transparent;
  color: var(--jade, #27ae60);
  border: 1px solid #27ae6044;
}

.status--deceased {
  background-color: transparent;
  color: #e57373;
  border: 1px solid #c0392b44;
}

.npc-selector__empty {
  padding: 2rem;
  text-align: center;
  color: var(--text-faint, #5a5248);
  font-size: 0.9rem;
  font-family: 'Ma Shan Zheng', serif;
}

.npc-selector__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 1.25rem;
  border-top: 1px solid #c9b89612;
  flex-shrink: 0;
}

.npc-selector__count {
  font-size: 0.75rem;
  color: var(--text-faint, #5a5248);
}

.npc-selector__btn {
  border: none;
  cursor: pointer;
  font-size: 0.85rem;
  padding: 0.5rem 1rem;
  transition: all 0.2s;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.06em;
}

.npc-selector__btn--cancel {
  background: transparent;
  border: 1px solid #c9b89633;
  color: var(--text-secondary, #c9b896);
}

.npc-selector__btn--cancel:hover {
  border-color: #c9b89655;
}
</style>
