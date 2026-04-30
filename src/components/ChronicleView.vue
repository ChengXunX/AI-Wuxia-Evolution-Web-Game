<template>
  <!-- 江湖年鉴视图：按游戏年份分组展示事件 -->
  <div class="chronicle-view">
    <div v-if="yearGroups.length === 0" class="chronicle-view__empty">
      江湖尚无风云录
    </div>

    <div
      v-for="group in yearGroups"
      :key="group.year"
      class="chronicle-year"
    >
      <!-- Year header -->
      <div class="chronicle-year__header">
        <span class="chronicle-year__title">第 {{ group.year }} 年</span>
        <span class="chronicle-year__count">{{ group.events.length }} 件大事</span>
      </div>

      <!-- Events under this year -->
      <ul class="chronicle-year__events" role="list">
        <li
          v-for="event in group.events"
          :key="event.id"
          class="chronicle-event"
          :class="{ 'chronicle-event--intervention': event.isPlayerIntervention }"
        >
          <div class="chronicle-event__meta">
            <span class="chronicle-event__month">第 {{ monthInYear(event.month) }} 月</span>
            <span
              v-if="event.isPlayerIntervention"
              class="chronicle-event__badge"
              aria-label="幕后操控"
            >幕后操控</span>
            <span class="chronicle-event__type">{{ typeLabel(event.type) }}</span>
          </div>
          <div class="chronicle-event__title">{{ event.title }}</div>
          <div class="chronicle-event__summary">{{ truncate(event.description, 80) }}</div>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { GameEvent } from '../types'

// ─── Props ────────────────────────────────────────────────────────────────────

const props = defineProps<{
  events: GameEvent[]
}>()

// ─── Constants ────────────────────────────────────────────────────────────────

const MONTHS_PER_YEAR = 12

// ─── Computed: group events by game year ─────────────────────────────────────

interface YearGroup {
  year: number
  events: GameEvent[]
}

const yearGroups = computed((): YearGroup[] => {
  if (props.events.length === 0) return []

  const map = new Map<number, GameEvent[]>()

  for (const event of props.events) {
    const year = Math.ceil(event.month / MONTHS_PER_YEAR)
    if (!map.has(year)) {
      map.set(year, [])
    }
    map.get(year)!.push(event)
  }

  // Sort years descending (newest first), events within year also descending
  return Array.from(map.entries())
    .sort(([a], [b]) => b - a)
    .map(([year, events]) => ({
      year,
      events: [...events].sort((a, b) => b.month - a.month),
    }))
})

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Returns the month number within the year (1-12) */
function monthInYear(month: number): number {
  const rem = month % MONTHS_PER_YEAR
  return rem === 0 ? MONTHS_PER_YEAR : rem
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

function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text
  return text.slice(0, maxLen) + '…'
}
</script>

<style scoped>
/* ── Root ─────────────────────────────────────────────────────────────────── */

.chronicle-view {
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: 0 0 12px;
}

.chronicle-view__empty {
  padding: 24px 16px;
  font-size: 0.82rem;
  color: #f5e6c844;
  text-align: center;
}

/* ── Year group ───────────────────────────────────────────────────────────── */

.chronicle-year {
  border-bottom: 1px solid #f5e6c811;
}

.chronicle-year__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px 6px;
  background-color: #1a1f2e;
  position: sticky;
  top: 0;
  z-index: 1;
}

.chronicle-year__title {
  font-size: 0.9rem;
  color: #c0392b;
  font-weight: 600;
  letter-spacing: 0.08em;
}

.chronicle-year__count {
  font-size: 0.72rem;
  color: #f5e6c855;
}

/* ── Year events list ─────────────────────────────────────────────────────── */

.chronicle-year__events {
  list-style: none;
  margin: 0;
  padding: 0;
}

/* ── Chronicle event item ─────────────────────────────────────────────────── */

.chronicle-event {
  padding: 8px 14px;
  border-bottom: 1px solid #f5e6c808;
  transition: background-color 0.12s;
}

.chronicle-event:hover {
  background-color: #1e2535;
}

.chronicle-event--intervention {
  border-left: 2px solid #c0392b;
}

.chronicle-event__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 3px;
}

.chronicle-event__month {
  font-size: 0.7rem;
  color: #f5e6c855;
  white-space: nowrap;
}

.chronicle-event__badge {
  font-size: 0.65rem;
  padding: 1px 6px;
  background-color: #7d1a1a;
  color: #f5e6c8cc;
  border: 1px solid #c0392b66;
  border-radius: 8px;
  letter-spacing: 0.04em;
}

.chronicle-event__type {
  font-size: 0.68rem;
  color: #f5e6c844;
}

.chronicle-event__title {
  font-size: 0.82rem;
  color: #f5e6c8;
  margin-bottom: 2px;
  letter-spacing: 0.03em;
}

.chronicle-event__summary {
  font-size: 0.75rem;
  color: #f5e6c877;
  line-height: 1.5;
}
</style>
