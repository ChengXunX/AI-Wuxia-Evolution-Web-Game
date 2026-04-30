<template>
  <div class="world-map" :class="{ 'world-map--history': isHistoryMode }">
    <!-- ── History mode indicator ──────────────────────────────────────────── -->
    <div v-if="isHistoryMode" class="history-badge" role="status" aria-live="polite">
      历史模式 · 第 {{ timelineMonth }} 月
    </div>

    <!-- ── SVG map ─────────────────────────────────────────────────────────── -->
    <svg
      class="world-map__svg"
      :viewBox="`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`"
      preserveAspectRatio="xMidYMid meet"
      aria-label="江湖地图"
      role="img"
    >
      <!-- Background texture lines -->
      <defs>
        <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#f5e6c808" stroke-width="0.5" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#grid)" />

      <!-- ── Event markers ─────────────────────────────────────────────────── -->
      <g class="event-markers">
        <g
          v-for="marker in recentEventMarkers"
          :key="marker.event.id"
          class="event-marker"
          :transform="`translate(${marker.x}, ${marker.y})`"
          @click="handleEventMarkerClick(marker.event)"
          role="button"
          :aria-label="`事件：${marker.event.title}`"
          tabindex="0"
          @keydown.enter="handleEventMarkerClick(marker.event)"
        >
          <circle r="5" class="event-marker__dot" />
          <circle r="9" class="event-marker__ring" />
        </g>
      </g>

      <!-- ── Faction nodes ─────────────────────────────────────────────────── -->
      <g class="faction-nodes">
        <g
          v-for="(node, index) in factionNodes"
          :key="node.faction.id"
          class="faction-node"
          :class="{
            'faction-node--dissolved': node.faction.status === 'dissolved',
            'faction-node--thriving': node.faction.status === 'thriving',
          }"
          :transform="`translate(${node.x}, ${node.y})`"
          @click="handleFactionClick(node.faction)"
          role="button"
          :aria-label="`门派：${node.faction.name}`"
          tabindex="0"
          @keydown.enter="handleFactionClick(node.faction)"
        >
          <!-- Outer glow ring for thriving factions -->
          <circle
            v-if="node.faction.status === 'thriving'"
            r="32"
            class="faction-node__glow"
            :style="{ fill: factionColor(node.faction) + '22' }"
          />

          <!-- Main circle -->
          <circle
            r="24"
            class="faction-node__circle"
            :style="{
              fill:
                node.faction.status === 'dissolved'
                  ? '#555'
                  : factionColor(node.faction),
            }"
          />

          <!-- Status icon -->
          <text class="faction-node__status-icon" text-anchor="middle" dominant-baseline="central">
            {{ statusIcon(node.faction.status) }}
          </text>

          <!-- Faction name -->
          <text
            class="faction-node__name"
            text-anchor="middle"
            :y="34"
          >
            {{ node.faction.name }}
          </text>

          <!-- Prestige value -->
          <text
            class="faction-node__prestige"
            text-anchor="middle"
            :y="50"
          >
            声望 {{ node.faction.prestige }}
          </text>

          <!-- Status label -->
          <text
            class="faction-node__status-label"
            :class="`faction-node__status-label--${node.faction.status}`"
            text-anchor="middle"
            :y="64"
          >
            {{ statusLabel(node.faction.status) }}
          </text>
        </g>
      </g>
    </svg>

    <!-- ── Timeline slider ─────────────────────────────────────────────────── -->
    <div class="timeline-bar">
      <span class="timeline-bar__label">第 1 月</span>
      <input
        type="range"
        class="timeline-bar__slider"
        :min="1"
        :max="latestEventMonth"
        :value="timelineMonth"
        @input="handleTimelineInput"
        aria-label="时间轴"
        v-tooltip="'拖动查看历史月份'"
      />
      <span class="timeline-bar__label">第 {{ latestEventMonth }} 月</span>
    </div>

    <!-- ── Faction detail panel ────────────────────────────────────────────── -->
    <Transition name="slide-in">
      <div
        v-if="selectedFaction"
        class="detail-panel"
        role="dialog"
        :aria-label="`${selectedFaction.name} 详情`"
        aria-modal="true"
      >
        <div class="detail-panel__header">
          <h2 class="detail-panel__title">{{ selectedFaction.name }}</h2>
          <button
            class="detail-panel__close"
            @click="selectedFaction = null"
            aria-label="关闭详情面板"
            v-tooltip="'关闭门派详情'"
          >
            ✕
          </button>
        </div>

        <div class="detail-panel__body">
          <!-- Leader -->
          <div class="detail-row">
            <span class="detail-row__label">掌门</span>
            <span class="detail-row__value">{{ leaderName(selectedFaction) }}</span>
          </div>

          <!-- Member count -->
          <div class="detail-row">
            <span class="detail-row__label">成员数</span>
            <span class="detail-row__value">{{ selectedFaction.memberIds.length }} 人</span>
          </div>

          <!-- Prestige -->
          <div class="detail-row">
            <span class="detail-row__label">声望</span>
            <span class="detail-row__value">{{ selectedFaction.prestige }}</span>
          </div>

          <!-- Status -->
          <div class="detail-row">
            <span class="detail-row__label">状态</span>
            <span
              class="detail-row__value"
              :class="`detail-row__value--${selectedFaction.status}`"
            >
              {{ statusLabel(selectedFaction.status) }}
            </span>
          </div>

          <!-- Prestige trend -->
          <div class="detail-row">
            <span class="detail-row__label">声望趋势</span>
            <span class="detail-row__value">{{ prestigeTrend(selectedFaction) }}</span>
          </div>

          <!-- Recent events -->
          <div class="detail-section">
            <h3 class="detail-section__title">近期事件</h3>
            <ul class="detail-events">
              <li
                v-for="event in recentFactionEvents(selectedFaction)"
                :key="event.id"
                class="detail-events__item"
              >
                <span class="detail-events__month">第 {{ event.month }} 月</span>
                <span class="detail-events__title">{{ event.title }}</span>
              </li>
              <li v-if="recentFactionEvents(selectedFaction).length === 0" class="detail-events__empty">
                暂无近期事件
              </li>
            </ul>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ── Event detail popup ──────────────────────────────────────────────── -->
    <Transition name="fade">
      <div
        v-if="selectedEvent"
        class="event-popup"
        role="dialog"
        :aria-label="`事件详情：${selectedEvent.title}`"
        aria-modal="true"
      >
        <div class="event-popup__header">
          <span class="event-popup__month">第 {{ selectedEvent.month }} 月</span>
          <button
            class="event-popup__close"
            @click="selectedEvent = null"
            aria-label="关闭事件详情"
          >
            ✕
          </button>
        </div>
        <h3 class="event-popup__title">{{ selectedEvent.title }}</h3>
        <p class="event-popup__desc">{{ selectedEvent.description }}</p>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useGameStore } from '../store/gameStore'
import type { Faction, GameEvent } from '../types'

// ─── Store ───────────────────────────────────────────────────────────────────

const store = useGameStore()

// ─── Constants ───────────────────────────────────────────────────────────────

const SVG_WIDTH = 800
const SVG_HEIGHT = 560

/** 10.1: Predefined palette of 10 distinct wuxia-themed colors */
const FACTION_COLORS = [
  '#c0392b', // vermillion red
  '#2980b9', // azure blue
  '#27ae60', // jade green
  '#8e44ad', // purple
  '#d35400', // burnt orange
  '#16a085', // teal
  '#f39c12', // gold
  '#2c3e50', // dark slate
  '#c0392b88', // muted red
  '#1abc9c', // emerald
]

// Preset faction colors (same as AvatarGenerator)
const FACTION_PRESET_COLORS: Record<string, string> = {
  shaolin: '#e67e22',
  wudang: '#3498db',
  emei: '#9b59b6',
  gaibang: '#27ae60',
  mingjiao: '#e74c3c',
}

function hashString(str: string): number {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i)
    hash = hash & hash
  }
  return Math.abs(hash)
}

function factionColor(faction: { id: string; name: string }): string {
  if (FACTION_PRESET_COLORS[faction.id]) {
    return FACTION_PRESET_COLORS[faction.id]
  }
  const hash = hashString(faction.name)
  const hue = hash % 360
  return `hsl(${hue}, 65%, 55%)`
}

// ─── Local state ─────────────────────────────────────────────────────────────

const selectedFaction = ref<Faction | null>(null)
const selectedEvent = ref<GameEvent | null>(null)

// ─── Computed: current month ──────────────────────────────────────────────────

const currentMonth = computed(() => store.worldState?.currentMonth ?? 1)

/** Latest month that has events */
const latestEventMonth = computed(() => {
  if (store.events.length === 0) return currentMonth.value
  return Math.max(...store.events.map(e => e.month))
})

/** Resolved timeline month: syncs with store.displayMonth */
const timelineMonth = computed(() => {
  if (store.displayMonth === 'latest') return latestEventMonth.value
  return store.displayMonth
})

// ─── Computed: history mode ───────────────────────────────────────────────────

const isHistoryMode = computed(() =>
  store.displayMonth !== 'latest' && timelineMonth.value < currentMonth.value
)

// ─── 10.1: Faction nodes with computed positions ─────────────────────────────

const factionNodes = computed(() => {
  if (!store.worldState) return []

  const factions = Object.values(store.worldState.factions)
  const count = factions.length
  if (count === 0) return []

  // Circular layout: distribute factions evenly around an ellipse
  const cx = SVG_WIDTH / 2
  const cy = SVG_HEIGHT / 2 - 30 // shift up slightly to leave room for timeline
  const rx = Math.min(SVG_WIDTH * 0.38, 280)
  const ry = Math.min(SVG_HEIGHT * 0.36, 180)

  return factions.map((faction, index) => {
    const angle = (2 * Math.PI * index) / count - Math.PI / 2
    const x = cx + rx * Math.cos(angle)
    const y = cy + ry * Math.sin(angle)
    return { faction, x, y }
  })
})

// ─── 10.4: Recent event markers (last 6 months) ───────────────────────────────

const recentEventMarkers = computed(() => {
  if (!store.worldState) return []

  const month = currentMonth.value
  const cutoff = month - 6

  const recentEvents = store.events.filter((e) => e.month > cutoff && e.month <= month)

  return recentEvents.map((event) => {
    // Place marker near the first involved faction, or at a default position
    const factionId = event.involvedFactionIds[0]
    const node = factionNodes.value.find((n) => n.faction.id === factionId)

    let x: number
    let y: number

    if (node) {
      // Offset slightly from the faction node so it doesn't overlap
      const offsetAngle = (event.id.charCodeAt(0) / 255) * 2 * Math.PI
      x = node.x + 30 * Math.cos(offsetAngle)
      y = node.y + 30 * Math.sin(offsetAngle)
    } else {
      // Fallback: scatter near center based on event id hash
      const hash = event.id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)
      x = SVG_WIDTH / 2 + ((hash % 200) - 100)
      y = SVG_HEIGHT / 2 + (((hash * 7) % 160) - 80)
    }

    return { event, x, y }
  })
})

// ─── Helpers ─────────────────────────────────────────────────────────────────

function statusIcon(status: Faction['status']): string {
  switch (status) {
    case 'thriving':
      return '★'
    case 'normal':
      return '◆'
    case 'declining':
      return '▼'
    case 'dissolved':
      return '✕'
  }
}

function statusLabel(status: Faction['status']): string {
  switch (status) {
    case 'thriving':
      return '鼎盛'
    case 'normal':
      return '正常'
    case 'declining':
      return '衰落'
    case 'dissolved':
      return '解散'
  }
}

function leaderName(faction: Faction): string {
  if (!faction.leaderNpcId || !store.worldState) return '（无掌门）'
  const npc = store.worldState.npcs[faction.leaderNpcId]
  return npc ? npc.name : '（未知）'
}

function recentFactionEvents(faction: Faction): GameEvent[] {
  return store.events
    .filter((e) => e.involvedFactionIds.includes(faction.id))
    .sort((a, b) => b.month - a.month)
    .slice(0, 3)
}

function prestigeTrend(faction: Faction): string {
  // Look at prestige changes from recent events
  const recentChanges = store.events
    .filter((e) => e.involvedFactionIds.includes(faction.id) && faction.id in e.prestigeChanges)
    .sort((a, b) => b.month - a.month)
    .slice(0, 3)
    .map((e) => e.prestigeChanges[faction.id])

  if (recentChanges.length === 0) return '平稳'

  const total = recentChanges.reduce((sum, v) => sum + v, 0)
  if (total > 5) return '↑ 上升'
  if (total < -5) return '↓ 下降'
  return '→ 平稳'
}

// ─── Event handlers ───────────────────────────────────────────────────────────

function handleFactionClick(faction: Faction): void {
  selectedFaction.value = faction
  selectedEvent.value = null
}

function handleEventMarkerClick(event: GameEvent): void {
  selectedEvent.value = event
}

function handleTimelineInput(e: Event): void {
  const input = e.target as HTMLInputElement
  const month = Number(input.value)
  // If dragged to the rightmost position (latest), switch to 'latest' mode
  if (month >= latestEventMonth.value) {
    store.setDisplayMonth('latest')
  } else {
    store.setDisplayMonth(month)
  }
}
</script>

<style scoped>
/* ── Root ─────────────────────────────────────────────────────────────────── */

.world-map {
  position: relative;
  width: 100%;
  height: 100%;
  background-color: #0a0a0f;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-family: 'Noto Serif SC', 'SimSun', serif;
  /* 宣纸纹理 */
  background-image:
    radial-gradient(ellipse at 30% 40%, rgba(200, 180, 150, 0.03) 0%, transparent 50%),
    radial-gradient(ellipse at 70% 60%, rgba(200, 180, 150, 0.02) 0%, transparent 50%),
    linear-gradient(180deg, #0a0a0f 0%, #0f0d0a 50%, #0a0a0f 100%);
}

/* ── History mode tint ────────────────────────────────────────────────────── */

.world-map--history .world-map__svg {
  filter: sepia(0.4) brightness(0.85);
}

/* ── History badge ────────────────────────────────────────────────────────── */

.history-badge {
  position: absolute;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  background: transparent;
  color: var(--cinnabar, #c0392b);
  font-size: 0.82rem;
  padding: 4px 14px;
  border: 1px solid var(--cinnabar, #c0392b);
  z-index: 10;
  letter-spacing: 0.1em;
  pointer-events: none;
  font-family: 'Ma Shan Zheng', serif;
}

/* ── SVG map ──────────────────────────────────────────────────────────────── */

.world-map__svg {
  flex: 1;
  width: 100%;
  height: 100%;
  min-height: 0;
}

/* ── Faction nodes ────────────────────────────────────────────────────────── */

.faction-node {
  cursor: pointer;
}

.faction-node:hover .faction-node__circle {
  stroke-width: 2.5;
  stroke: #c9b89666;
}

.faction-node:focus {
  outline: none;
}

.faction-node:focus .faction-node__circle {
  stroke: var(--text-primary, #e8dcc8);
  stroke-width: 2;
}

.faction-node__circle {
  stroke: #c9b89633;
  stroke-width: 1.5;
  transition: fill 0.3s ease;
}

.faction-node--dissolved .faction-node__circle {
  fill: #444 !important;
  stroke: #66666666;
  opacity: 0.55;
}

.faction-node--dissolved .faction-node__name,
.faction-node--dissolved .faction-node__prestige,
.faction-node--dissolved .faction-node__status-label,
.faction-node--dissolved .faction-node__status-icon {
  opacity: 0.45;
}

.faction-node__glow {
  animation: pulse 2.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 0.4; r: 30; }
  50% { opacity: 0.8; r: 36; }
}

.faction-node__status-icon {
  font-size: 14px;
  fill: #f5e6c8cc;
  pointer-events: none;
}

.faction-node__name {
  font-size: 12px;
  fill: var(--text-primary, #e8dcc8);
  font-weight: 600;
  letter-spacing: 0.05em;
  pointer-events: none;
  font-family: 'Ma Shan Zheng', serif;
}

.faction-node__prestige {
  font-size: 10px;
  fill: var(--text-muted, #8a7e6a);
  pointer-events: none;
}

.faction-node__status-label {
  font-size: 10px;
  pointer-events: none;
}

.faction-node__status-label--thriving {
  fill: #f39c12;
}

.faction-node__status-label--normal {
  fill: #f5e6c8aa;
}

.faction-node__status-label--declining {
  fill: #e74c3c;
}

.faction-node__status-label--dissolved {
  fill: #888;
}

/* ── Event markers ────────────────────────────────────────────────────────── */

.event-marker {
  cursor: pointer;
}

.event-marker:focus {
  outline: none;
}

.event-marker__dot {
  fill: #c0392b;
  opacity: 0.9;
}

.event-marker__ring {
  fill: none;
  stroke: #c0392b;
  stroke-width: 1;
  opacity: 0.4;
  animation: ripple 2s ease-out infinite;
}

@keyframes ripple {
  0% { r: 6; opacity: 0.6; }
  100% { r: 14; opacity: 0; }
}

/* ── Timeline bar ─────────────────────────────────────────────────────────── */

.timeline-bar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 8px 20px 10px;
  background-color: #0a0a0fdd;
  border-top: 1px solid #c9b89612;
  flex-shrink: 0;
}

.timeline-bar__label {
  font-size: 0.75rem;
  color: var(--text-muted, #8a7e6a);
  white-space: nowrap;
  min-width: 48px;
}

.timeline-bar__label:last-child {
  text-align: right;
}

.timeline-bar__slider {
  flex: 1;
  -webkit-appearance: none;
  appearance: none;
  height: 3px;
  background: linear-gradient(to right, var(--cinnabar, #c0392b), #c9b89622);
  outline: none;
  cursor: pointer;
}

.timeline-bar__slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--cinnabar, #c0392b);
  border: 1px solid var(--text-primary, #e8dcc8);
  cursor: pointer;
}

.timeline-bar__slider::-moz-range-thumb {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--cinnabar, #c0392b);
  border: 1px solid var(--text-primary, #e8dcc8);
  cursor: pointer;
}

/* ── Detail panel ─────────────────────────────────────────────────────────── */

.detail-panel {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 280px;
  background: linear-gradient(180deg, #1a1510 0%, #1e1812 50%, #1a1510 100%);
  border-left: 1px solid #c9b89622;
  display: flex;
  flex-direction: column;
  z-index: 20;
  overflow-y: auto;
  box-shadow: -4px 0 20px rgba(0, 0, 0, 0.3);
}

.detail-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 16px 12px;
  border-bottom: 1px solid #c9b89612;
  flex-shrink: 0;
}

.detail-panel__title {
  font-size: 1.1rem;
  color: var(--text-primary, #e8dcc8);
  margin: 0;
  letter-spacing: 0.08em;
  font-family: 'Ma Shan Zheng', serif;
}

.detail-panel__close {
  background: none;
  border: none;
  color: var(--text-faint, #5a5248);
  font-size: 1rem;
  cursor: pointer;
  padding: 4px 8px;
  transition: color 0.15s;
  font-family: inherit;
}

.detail-panel__close:hover {
  color: var(--cinnabar, #c0392b);
}

.detail-panel__body {
  padding: 12px 16px;
  flex: 1;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: 6px 0;
  border-bottom: 1px solid #c9b89608;
}

.detail-row__label {
  font-size: 0.8rem;
  color: var(--text-muted, #8a7e6a);
}

.detail-row__value {
  font-size: 0.875rem;
  color: var(--text-primary, #e8dcc8);
}

.detail-row__value--thriving {
  color: #f39c12;
}

.detail-row__value--declining {
  color: #e74c3c;
}

.detail-row__value--dissolved {
  color: #888;
}

.detail-section {
  margin-top: 16px;
}

.detail-section__title {
  font-size: 0.8rem;
  color: var(--text-muted, #8a7e6a);
  margin: 0 0 8px;
  letter-spacing: 0.06em;
  font-family: 'Ma Shan Zheng', serif;
}

.detail-events {
  list-style: none;
  margin: 0;
  padding: 0;
}

.detail-events__item {
  display: flex;
  gap: 8px;
  padding: 5px 0;
  border-bottom: 1px solid #f5e6c808;
  font-size: 0.8rem;
}

.detail-events__month {
  color: #f5e6c855;
  white-space: nowrap;
  flex-shrink: 0;
}

.detail-events__title {
  color: #f5e6c8cc;
}

.detail-events__empty {
  font-size: 0.8rem;
  color: #f5e6c844;
  padding: 4px 0;
}

/* ── Event popup ──────────────────────────────────────────────────────────── */

.event-popup {
  position: absolute;
  bottom: 60px;
  left: 50%;
  transform: translateX(-50%);
  width: 340px;
  max-width: calc(100% - 40px);
  background: linear-gradient(180deg, #1a1510 0%, #1e1812 50%, #1a1510 100%);
  border: 1px solid #c0392b33;
  padding: 14px 16px;
  z-index: 30;
  box-shadow:
    0 4px 24px rgba(0, 0, 0, 0.6),
    inset 0 0 15px rgba(0, 0, 0, 0.1);
}

.event-popup__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.event-popup__month {
  font-size: 0.75rem;
  color: var(--text-muted, #8a7e6a);
}

.event-popup__close {
  background: none;
  border: none;
  color: var(--text-faint, #5a5248);
  font-size: 0.9rem;
  cursor: pointer;
  padding: 2px 6px;
  transition: color 0.15s;
  font-family: inherit;
}

.event-popup__close:hover {
  color: var(--cinnabar, #c0392b);
}

.event-popup__title {
  font-size: 0.95rem;
  color: var(--text-primary, #e8dcc8);
  margin: 0 0 8px;
  letter-spacing: 0.06em;
  font-family: 'Ma Shan Zheng', serif;
}

.event-popup__desc {
  font-size: 0.8rem;
  color: var(--text-secondary, #c9b896);
  line-height: 1.6;
  margin: 0;
}

/* ── Transitions ──────────────────────────────────────────────────────────── */

.slide-in-enter-active,
.slide-in-leave-active {
  transition: transform 0.25s ease, opacity 0.25s ease;
}

.slide-in-enter-from,
.slide-in-leave-to {
  transform: translateX(100%);
  opacity: 0;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
