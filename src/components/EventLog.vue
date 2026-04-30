<template>
  <div class="event-log">
    <!-- ── Panel header with tab toggle ───────────────────────────────────── -->
    <div class="event-log__header">
      <div class="event-log__tabs" role="tablist">
        <button
          class="event-log__tab"
          :class="{ 'event-log__tab--active': activeView === 'stream' }"
          role="tab"
          :aria-selected="activeView === 'stream'"
          v-tooltip="'查看近期风云事件'"
          @click="activeView = 'stream'"
        >
          风云录
        </button>
        <button
          class="event-log__tab"
          :class="{ 'event-log__tab--active': activeView === 'chronicle' }"
          role="tab"
          :aria-selected="activeView === 'chronicle'"
          v-tooltip="'查看江湖编年史'"
          @click="activeView = 'chronicle'"
        >
          江湖年鉴
        </button>
      </div>
      <span class="event-log__total">共 {{ store.events.length }} 件</span>
    </div>

    <!-- ── Event stream view ───────────────────────────────────────────────── -->
    <template v-if="activeView === 'stream'">
      <!-- Type filter + search row -->
      <div class="event-log__toolbar">
        <div class="event-log__filters" role="group" aria-label="事件类型筛选">
          <button
            v-for="filter in TYPE_FILTERS"
            :key="filter.value"
            class="filter-btn"
            :class="{ 'filter-btn--active': activeTypeFilter === filter.value }"
            @click="activeTypeFilter = filter.value"
          >
            {{ filter.label }}
          </button>
        </div>
        <input
          v-model="searchQuery"
          type="text"
          class="event-log__search-input"
          placeholder="探听…"
          aria-label="关键词搜索"
        />
      </div>

      <!-- Month filter bar -->
      <div class="event-log__months">
        <button
          class="month-btn"
          :class="{ 'month-btn--active': store.displayMonth === 'latest' }"
          @click="store.setDisplayMonth('latest')"
        >最新</button>
        <button
          v-for="m in visibleMonths"
          :key="m"
          class="month-btn"
          :class="{ 'month-btn--active': store.displayMonth === m }"
          @click="store.setDisplayMonth(m)"
        >{{ formatMonth(m) }}</button>
        <button
          v-if="hasHiddenMonths"
          class="month-btn month-btn--expand"
          @click="showAllMonths = true"
        >更早…</button>
        <button
          v-if="showAllMonths && availableMonths.length > COLLAPSED_MONTH_COUNT"
          class="month-btn month-btn--expand"
          @click="showAllMonths = false"
        >收起</button>
      </div>

      <!-- Event list -->
      <div class="event-log__list-wrapper" ref="listWrapperRef">
        <TransitionGroup
          name="event-fade"
          tag="ul"
          class="event-list"
          role="list"
        >
          <template v-for="(group, month) in groupedByMonth" :key="'g'+month">
            <li class="event-month-header" :data-month="month">
              {{ formatMonth(Number(month)) }}
            </li>
            <li
              v-for="event in group"
              :key="event.id"
              class="event-item"
              :class="{
                'event-item--expanded': expandedEventId === event.id,
                'event-item--intervention': event.isPlayerIntervention,
              }"
              @click="toggleExpand(event.id)"
              role="button"
              tabindex="0"
              :aria-expanded="expandedEventId === event.id"
              @keydown.enter="toggleExpand(event.id)"
              @keydown.space.prevent="toggleExpand(event.id)"
            >
              <div class="event-item__header">
                <div class="event-item__meta">
                  <span
                    v-if="event.isPlayerIntervention"
                    class="event-item__badge"
                  >幕后操控</span>
                  <span class="event-item__type">{{ typeLabel(event.type) }}</span>
                </div>
                <span class="event-item__expand-icon">
                  {{ expandedEventId === event.id ? '▲' : '▼' }}
                </span>
              </div>
              <div class="event-item__title">{{ event.title }}</div>
              <Transition name="expand">
                <div v-if="expandedEventId === event.id" class="event-item__description">
                  {{ event.description }}
                  <div v-if="event.involvedNpcIds.length > 0 || event.involvedFactionIds.length > 0" class="event-item__involved">
                    <span v-if="event.involvedNpcIds.length > 0" class="event-item__involved-label">
                      涉及人物：{{ npcNames(event.involvedNpcIds).join('、') }}
                    </span>
                    <span v-if="event.involvedFactionIds.length > 0" class="event-item__involved-label">
                      涉及门派：{{ factionNames(event.involvedFactionIds).join('、') }}
                    </span>
                  </div>
                </div>
              </Transition>
            </li>
          </template>

          <!-- Empty state -->
          <li v-if="filteredEvents.length === 0" key="empty" class="event-list__empty">
            江湖尚且风平浪静
          </li>
        </TransitionGroup>
      </div>
    </template>

    <!-- ── Chronicle view ─────────────────────────────────────────────────── -->
    <template v-else>
      <div class="event-log__chronicle-wrapper">
        <ChronicleView :events="store.events" />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useGameStore } from '../store/gameStore'
import type { GameEvent } from '../types'
import ChronicleView from './ChronicleView.vue'

// ─── Store ───────────────────────────────────────────────────────────────────

const store = useGameStore()

// ─── Local state ─────────────────────────────────────────────────────────────

const activeView = ref<'stream' | 'chronicle'>('stream')
const activeTypeFilter = ref<GameEvent['type'] | 'all'>('all')
const searchQuery = ref('')
const expandedEventId = ref<string | null>(null)
const listWrapperRef = ref<HTMLElement | null>(null)

/** Whether the month bar is fully expanded (showing all months) */
const showAllMonths = ref(false)

/** Max months to show in collapsed state */
const COLLAPSED_MONTH_COUNT = 5

// ─── Computed ────────────────────────────────────────────────────────────────

/** All months that have events, sorted descending */
const availableMonths = computed(() => {
  const months = new Set(store.events.map(e => e.month))
  return [...months].sort((a, b) => b - a)
})

/** Months visible in the month bar (collapsed or expanded) */
const visibleMonths = computed(() => {
  if (showAllMonths.value || availableMonths.value.length <= COLLAPSED_MONTH_COUNT) {
    return availableMonths.value
  }
  return availableMonths.value.slice(0, COLLAPSED_MONTH_COUNT)
})

/** Whether there are hidden months (for showing "更早" button) */
const hasHiddenMonths = computed(() =>
  !showAllMonths.value && availableMonths.value.length > COLLAPSED_MONTH_COUNT
)

/** Latest month that has events */
const latestMonth = computed(() =>
  availableMonths.value.length > 0 ? availableMonths.value[0] : null
)

/** Resolved month for filtering: 'latest' → actual latest month number */
const resolvedMonth = computed((): number | null => {
  if (store.displayMonth === 'latest') return latestMonth.value
  return store.displayMonth
})

// ─── Constants ────────────────────────────────────────────────────────────────

const TYPE_FILTERS: { value: GameEvent['type'] | 'all'; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'faction_conflict', label: '门派冲突' },
  { value: 'hero_rise', label: '英雄崛起' },
  { value: 'martial_tournament', label: '武林大会' },
  { value: 'natural_disaster', label: '自然灾害' },
  { value: 'other', label: '其他' },
]

// ─── Computed: filtered events (reverse chronological) ───────────────────────

const filteredEvents = computed((): GameEvent[] => {
  let result = [...store.events].sort((a, b) => b.month - a.month)

  // Month filter
  const month = resolvedMonth.value
  if (month != null) {
    result = result.filter((e) => e.month === month)
  }

  if (activeTypeFilter.value !== 'all') {
    result = result.filter((e) => e.type === activeTypeFilter.value)
  }

  const query = searchQuery.value.trim().toLowerCase()
  if (query) {
    result = result.filter((event) => {
      const npcMatch = event.involvedNpcIds.some((id) => {
        const npc = store.worldState?.npcs[id]
        return npc?.name.toLowerCase().includes(query)
      })
      if (npcMatch) return true
      const factionMatch = event.involvedFactionIds.some((id) => {
        const faction = store.worldState?.factions[id]
        return faction?.name.toLowerCase().includes(query)
      })
      return factionMatch
    })
  }

  return result
})

/** Group filtered events by month (descending) for section headers */
const groupedByMonth = computed((): Record<number, GameEvent[]> => {
  const groups: Record<number, GameEvent[]> = {}
  for (const event of filteredEvents.value) {
    if (!groups[event.month]) groups[event.month] = []
    groups[event.month].push(event)
  }
  return groups
})

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Format month number as "X年X月" */
function formatMonth(month: number): string {
  const year = Math.ceil(month / 12)
  const m = ((month - 1) % 12) + 1
  return `${year}年${m}月`
}

function typeLabel(type: GameEvent['type']): string {
  switch (type) {
    case 'faction_conflict':
      return '门派冲突'
    case 'hero_rise':
      return '英雄崛起'
    case 'martial_tournament':
      return '武林大会'
    case 'natural_disaster':
      return '自然灾害'
    case 'other':
      return '其他'
  }
}

function npcNames(ids: string[]): string[] {
  if (!store.worldState) return ids
  return ids.map((id) => store.worldState!.npcs[id]?.name ?? id)
}

function factionNames(ids: string[]): string[] {
  if (!store.worldState) return ids
  return ids.map((id) => store.worldState!.factions[id]?.name ?? id)
}

// ─── Event handlers ───────────────────────────────────────────────────────────

function toggleExpand(eventId: string): void {
  expandedEventId.value = expandedEventId.value === eventId ? null : eventId
}
</script>

<style scoped>
/* ── Root ─────────────────────────────────────────────────────────────────── */

.event-log {
  display: flex;
  flex-direction: column;
  height: 100%;
  background-color: #12161f;
  color: #f5e6c8;
  font-family: 'Noto Serif SC', 'SimSun', serif;
  overflow: hidden;
}

/* ── Header ───────────────────────────────────────────────────────────────── */

.event-log__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 14px 0;
  border-bottom: 1px solid #f5e6c811;
  flex-shrink: 0;
}

.event-log__tabs {
  display: flex;
  gap: 0;
}

.event-log__tab {
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  color: #f5e6c866;
  font-size: 0.82rem;
  padding: 6px 12px 8px;
  cursor: pointer;
  font-family: inherit;
  letter-spacing: 0.06em;
  transition: color 0.15s, border-color 0.15s;
}

.event-log__tab:hover {
  color: #f5e6c8cc;
}

.event-log__tab--active {
  color: #f5e6c8;
  border-bottom-color: #c0392b;
}

.event-log__total {
  font-size: 0.72rem;
  color: #f5e6c844;
  padding-bottom: 8px;
}

/* ── Toolbar (filters + search) ──────────────────────────────────────────── */

.event-log__toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  flex-shrink: 0;
}

.event-log__toolbar .event-log__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  flex-shrink: 0;
}

.event-log__toolbar .event-log__search-input {
  flex: 1;
  min-width: 0;
}

/* ── Filters ──────────────────────────────────────────────────────────────── */

.event-log__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 8px 10px 4px;
  flex-shrink: 0;
}

.filter-btn {
  background: none;
  border: 1px solid #c9b89622;
  color: var(--text-muted, #8a7e6a);
  font-size: 0.72rem;
  padding: 3px 10px;
  cursor: pointer;
  font-family: 'Ma Shan Zheng', serif;
  transition: all 0.2s;
  white-space: nowrap;
  letter-spacing: 0.04em;
}

.filter-btn:hover {
  color: var(--text-primary, #e8dcc8);
  border-color: #c9b89644;
}

.filter-btn--active {
  background-color: transparent;
  color: var(--cinnabar, #c0392b);
  border-color: var(--cinnabar, #c0392b);
}

/* ── Month filter ─────────────────────────────────────────────────────────── */

.event-log__months {
  display: flex;
  gap: 4px;
  padding: 6px 10px;
  overflow-x: auto;
  flex-shrink: 0;
}

.month-btn {
  background: none;
  border: 1px solid #c9b89622;
  color: var(--text-muted, #8a7e6a);
  font-size: 0.7rem;
  padding: 2px 8px;
  cursor: pointer;
  font-family: 'Ma Shan Zheng', serif;
  transition: all 0.15s;
  white-space: nowrap;
  letter-spacing: 0.04em;
}

.month-btn:hover {
  color: var(--text-primary, #e8dcc8);
  border-color: #c9b89644;
}

.month-btn--active {
  background-color: transparent;
  color: var(--cinnabar, #c0392b);
  border-color: var(--cinnabar, #c0392b);
}

.month-btn--expand {
  color: var(--text-muted, #8a7e6a);
  border-style: dashed;
  font-style: italic;
}

.month-btn--expand:hover {
  color: var(--cinnabar, #c0392b);
  border-color: var(--cinnabar, #c0392b);
  border-style: solid;
}

/* ── Search ───────────────────────────────────────────────────────────────── */

.event-log__search {
  padding: 4px 10px 6px;
  flex-shrink: 0;
}

.event-log__search-input {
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

.event-log__search-input::placeholder {
  color: var(--text-faint, #5a5248);
}

.event-log__search-input:focus {
  border-color: var(--cinnabar, #c0392b);
}

/* ── Event list wrapper ───────────────────────────────────────────────────── */

.event-log__list-wrapper {
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}

.event-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

/* ── Month header ────────────────────────────────────────────────────────── */

.event-month-header {
  padding: 6px 14px 4px;
  font-size: 0.72rem;
  color: var(--cinnabar, #c0392b);
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.08em;
  border-bottom: 1px solid #c9b89612;
  background-color: #c9b89606;
}

/* ── Event item ───────────────────────────────────────────────────────────── */

.event-item {
  padding: 8px 14px;
  border-bottom: 1px solid #c9b89608;
  cursor: pointer;
  transition: all 0.15s;
  outline: none;
}

.event-item:hover {
  background-color: #c9b89608;
}

.event-item:focus {
  background-color: #c9b89608;
  box-shadow: inset 2px 0 0 var(--cinnabar, #c0392b);
}

.event-item--intervention {
  border-left: 2px solid #c0392b;
}

.event-item__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 3px;
}

.event-item__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.event-item__month {
  font-size: 0.7rem;
  color: var(--text-muted, #8a7e6a);
  white-space: nowrap;
}

/* 12.6: Player intervention badge */
.event-item__badge {
  font-size: 0.65rem;
  padding: 1px 6px;
  background-color: transparent;
  color: var(--cinnabar, #c0392b);
  border: 1px solid var(--cinnabar, #c0392b);
  letter-spacing: 0.04em;
  font-family: 'Ma Shan Zheng', serif;
}

.event-item__type {
  font-size: 0.68rem;
  color: #f5e6c844;
}

.event-item__expand-icon {
  font-size: 0.6rem;
  color: #f5e6c844;
  flex-shrink: 0;
}

.event-item__title {
  font-size: 0.85rem;
  color: var(--text-primary, #e8dcc8);
  letter-spacing: 0.03em;
  line-height: 1.4;
}

/* ── Expanded description ─────────────────────────────────────────────────── */

.event-item__description {
  margin-top: 8px;
  font-size: 0.8rem;
  color: var(--text-secondary, #c9b896);
  line-height: 1.7;
  border-top: 1px solid #c9b89612;
  padding-top: 8px;
}

.event-item__involved {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.event-item__involved-label {
  font-size: 0.72rem;
  color: #f5e6c866;
}

/* ── Empty state ──────────────────────────────────────────────────────────── */

.event-list__empty {
  padding: 24px 14px;
  font-size: 0.82rem;
  color: var(--text-faint, #5a5248);
  text-align: center;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.08em;
}

/* ── Chronicle wrapper ────────────────────────────────────────────────────── */

.event-log__chronicle-wrapper {
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}

/* ── Transitions ──────────────────────────────────────────────────────────── */

/* 12.1: Fade-in for new events appearing at top */
.event-fade-enter-active {
  transition: opacity 0.4s ease, transform 0.4s ease;
}

.event-fade-leave-active {
  transition: opacity 0.2s ease;
}

.event-fade-enter-from {
  opacity: 0;
  transform: translateY(-8px);
}

.event-fade-leave-to {
  opacity: 0;
}

/* Expand/collapse transition for description */
.expand-enter-active,
.expand-leave-active {
  transition: opacity 0.2s ease, max-height 0.25s ease;
  overflow: hidden;
  max-height: 400px;
}

.expand-enter-from,
.expand-leave-to {
  opacity: 0;
  max-height: 0;
}
</style>
