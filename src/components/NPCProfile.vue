<template>
  <!-- ── Modal overlay ──────────────────────────────────────────────────────── -->
  <Transition name="fade">
    <div
      v-if="npc"
      class="npc-profile-overlay"
      role="dialog"
      :aria-label="`NPC 档案：${npc.name}`"
      aria-modal="true"
      @click.self="$emit('close')"
    >
      <div class="npc-profile">
        <!-- ── Header ──────────────────────────────────────────────────────── -->
        <div class="npc-profile__header">
          <div class="npc-profile__avatar-row">
            <AvatarGenerator
              :name="npc.name"
              type="npc"
              size="xl"
              :faction-id="npc.factionId"
              :faction-name="factionName"
              :martial-level="npc.martialLevel"
              :status="npc.status"
            />
            <div class="npc-profile__title-group">
              <div class="npc-profile__title-row">
                <h2 class="npc-profile__name">{{ npc.name }}</h2>
                <span
                  class="npc-profile__status-badge"
                  :class="npc.status === 'alive' ? 'npc-profile__status-badge--alive' : 'npc-profile__status-badge--deceased'"
                >
                  {{ npc.status === 'alive' ? '在世' : '已殁' }}
                </span>
              </div>
              <span class="npc-profile__faction-label">{{ factionName }} · 第 {{ npc.martialLevel }} 层</span>
            </div>
          </div>
          <button
            class="npc-profile__close"
            @click="$emit('close')"
            aria-label="关闭 NPC 档案"
            v-tooltip="'关闭档案'"
          >
            ✕
          </button>
        </div>

        <!-- ── Scrollable body ─────────────────────────────────────────────── -->
        <div class="npc-profile__body">
          <!-- Basic info -->
          <section class="profile-section">
            <h3 class="profile-section__title">基本信息</h3>
            <div class="profile-info-grid">
              <div class="profile-info-row">
                <span class="profile-info-row__label">所属门派</span>
                <span class="profile-info-row__value">{{ factionName }}</span>
              </div>
              <div class="profile-info-row">
                <span class="profile-info-row__label">武功等级</span>
                <span class="profile-info-row__value">
                  <span class="martial-level">
                    <span
                      v-for="i in 10"
                      :key="i"
                      class="martial-level__pip"
                      :class="i <= npc.martialLevel ? 'martial-level__pip--filled' : ''"
                    ></span>
                  </span>
                  <span class="martial-level__text">第 {{ npc.martialLevel }} 层</span>
                </span>
              </div>
            </div>
          </section>

          <!-- Personality traits -->
          <section class="profile-section">
            <h3 class="profile-section__title">性格特征</h3>
            <ul class="trait-list">
              <li v-for="trait in npc.traits" :key="trait" class="trait-list__item">
                {{ trait }}
              </li>
              <li v-if="npc.traits.length === 0" class="trait-list__empty">暂无记录</li>
            </ul>
          </section>

          <!-- Inner state -->
          <section class="profile-section">
            <h3 class="profile-section__title">内心状态</h3>
            <div class="inner-state">
              <div class="inner-state__row">
                <span class="inner-state__label">当前目标</span>
                <span class="inner-state__value">{{ npc.innerState.goal || '未知' }}</span>
              </div>
              <div class="inner-state__row">
                <span class="inner-state__label">情绪倾向</span>
                <span class="inner-state__value">{{ npc.innerState.emotion || '未知' }}</span>
              </div>
            </div>
          </section>

          <!-- Relationship graph -->
          <section class="profile-section">
            <h3 class="profile-section__title">关系图谱</h3>
            <div class="relationship-graph-container">
              <svg
                v-if="relationshipNodes.length > 0"
                class="relationship-graph"
                :viewBox="`0 0 ${GRAPH_W} ${GRAPH_H}`"
                preserveAspectRatio="xMidYMid meet"
                aria-label="NPC 关系图谱"
                role="img"
              >
                <!-- Relationship lines -->
                <g class="rel-lines">
                  <line
                    v-for="rel in relationshipNodes"
                    :key="rel.npcId"
                    class="rel-line"
                    :x1="CENTER_X"
                    :y1="CENTER_Y"
                    :x2="rel.x"
                    :y2="rel.y"
                    :stroke="rel.value > 0 ? '#27ae60' : '#c0392b'"
                    :stroke-width="rel.strokeWidth"
                    stroke-opacity="0.75"
                  />
                </g>

                <!-- Center NPC node -->
                <circle
                  :cx="CENTER_X"
                  :cy="CENTER_Y"
                  r="22"
                  class="rel-node rel-node--center"
                />
                <text
                  :x="CENTER_X"
                  :y="CENTER_Y"
                  class="rel-node-label rel-node-label--center"
                  text-anchor="middle"
                  dominant-baseline="central"
                >
                  {{ npc.name }}
                </text>

                <!-- Related NPC nodes -->
                <g v-for="rel in relationshipNodes" :key="`node-${rel.npcId}`">
                  <circle
                    :cx="rel.x"
                    :cy="rel.y"
                    r="18"
                    class="rel-node"
                    :class="rel.value > 0 ? 'rel-node--positive' : 'rel-node--negative'"
                  />
                  <text
                    :x="rel.x"
                    :y="rel.y + 28"
                    class="rel-node-label"
                    text-anchor="middle"
                  >
                    {{ rel.name }}
                  </text>
                  <text
                    :x="rel.x"
                    :y="rel.y"
                    class="rel-value-label"
                    text-anchor="middle"
                    dominant-baseline="central"
                  >
                    {{ rel.value > 0 ? '+' : '' }}{{ rel.value }}
                  </text>
                </g>
              </svg>
              <p v-else class="relationship-graph__empty">暂无关系记录</p>
            </div>
          </section>

          <!-- Event history -->
          <section class="profile-section">
            <h3 class="profile-section__title">历史事件</h3>
            <ul class="event-history-list">
              <li
                v-for="event in sortedEventHistory"
                :key="event.id"
                class="event-history-item"
              >
                <span class="event-history-item__month">第 {{ event.month }} 月</span>
                <span class="event-history-item__type event-type-badge" :class="`event-type-badge--${event.type}`">
                  {{ eventTypeLabel(event.type) }}
                </span>
                <span class="event-history-item__title">{{ event.title }}</span>
              </li>
              <li v-if="sortedEventHistory.length === 0" class="event-history-list__empty">
                暂无参与事件
              </li>
            </ul>
          </section>
        </div>

        <!-- ── Footer: quick intervention ─────────────────────────────────── -->
        <div class="npc-profile__footer">
          <button
            class="btn-intervention"
            @click="$emit('open-intervention', npc.id)"
            :disabled="npc.status === 'deceased'"
            :title="npc.status === 'deceased' ? '已故 NPC 无法接受指令' : '向此 NPC 发送秘密指令'"
          >
            发送指令
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useGameStore } from '../store/gameStore'
import type { NPC, GameEvent } from '../types'
import AvatarGenerator from './AvatarGenerator.vue'

// ─── Props & Emits ───────────────────────────────────────────────────────────

const props = defineProps<{
  npc: NPC | null
}>()

const emit = defineEmits<{
  close: []
  'open-intervention': [npcId: string]
}>()

// ─── Store ───────────────────────────────────────────────────────────────────

const store = useGameStore()

// ─── Constants ───────────────────────────────────────────────────────────────

const GRAPH_W = 400
const GRAPH_H = 300
const CENTER_X = GRAPH_W / 2
const CENTER_Y = GRAPH_H / 2

// ─── Computed: faction name ───────────────────────────────────────────────────

const factionName = computed(() => {
  if (!props.npc) return '—'
  if (!props.npc.factionId || !store.worldState) return '散修'
  const faction = store.worldState.factions[props.npc.factionId]
  return faction ? faction.name : '散修'
})

// ─── Computed: relationship graph nodes ──────────────────────────────────────

interface RelNode {
  npcId: string
  name: string
  value: number
  x: number
  y: number
  strokeWidth: number
}

const relationshipNodes = computed((): RelNode[] => {
  if (!props.npc || !store.worldState) return []

  const entries = Object.entries(props.npc.relationships)
  if (entries.length === 0) return []

  const count = entries.length
  const radius = Math.min(GRAPH_W, GRAPH_H) * 0.38

  return entries.map(([npcId, value], index) => {
    const angle = (2 * Math.PI * index) / count - Math.PI / 2
    const x = CENTER_X + radius * Math.cos(angle)
    const y = CENTER_Y + radius * Math.sin(angle)

    const relatedNpc = store.worldState!.npcs[npcId]
    const name = relatedNpc ? relatedNpc.name : npcId

    // Stroke width proportional to absolute value (1–6px range)
    const absVal = Math.abs(value)
    const strokeWidth = 1 + (absVal / 100) * 5

    return { npcId, name, value, x, y, strokeWidth }
  })
})

// ─── Computed: sorted event history ──────────────────────────────────────────

const sortedEventHistory = computed((): GameEvent[] => {
  if (!props.npc) return []

  const eventIds = new Set(props.npc.eventHistory)
  return store.events
    .filter((e) => eventIds.has(e.id))
    .sort((a, b) => b.month - a.month)
})

// ─── Helpers ─────────────────────────────────────────────────────────────────

function eventTypeLabel(type: GameEvent['type']): string {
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
</script>

<style scoped>
/* ── Overlay ──────────────────────────────────────────────────────────────── */

.npc-profile-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(10, 10, 20, 0.78);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 500;
  padding: 20px;
}

/* ── Modal card ───────────────────────────────────────────────────────────── */

.npc-profile {
  background: linear-gradient(180deg, #1a1510 0%, #221c14 50%, #1a1510 100%);
  border: 1px solid #c0392b22;
  border-top: 2px solid #c0392b44;
  width: 100%;
  max-width: 560px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  box-shadow:
    0 8px 40px rgba(0, 0, 0, 0.7),
    inset 0 0 25px rgba(0, 0, 0, 0.15);
  font-family: 'Noto Serif SC', 'SimSun', serif;
  color: var(--text-primary, #e8dcc8);
  position: relative;
}

.npc-profile::after {
  content: '';
  position: absolute;
  inset: 5px;
  border: 1px solid #c9b89608;
  pointer-events: none;
}

/* ── Header ───────────────────────────────────────────────────────────────── */

.npc-profile__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 18px 20px 14px;
  border-bottom: 1px solid #c9b89612;
  flex-shrink: 0;
}

.npc-profile__avatar-row {
  display: flex;
  align-items: center;
  gap: 14px;
  flex: 1;
  min-width: 0;
}

.npc-profile__title-group {
  flex: 1;
  min-width: 0;
}

.npc-profile__title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.npc-profile__faction-label {
  display: block;
  font-size: 0.78rem;
  color: var(--text-muted, #8a7e6a);
  margin-top: 4px;
}

.npc-profile__name {
  font-size: 1.3rem;
  margin: 0;
  letter-spacing: 0.08em;
  color: var(--text-primary, #e8dcc8);
  font-family: 'Ma Shan Zheng', serif;
}

.npc-profile__status-badge {
  font-size: 0.7rem;
  padding: 2px 8px;
  border-radius: 10px;
  letter-spacing: 0.06em;
}

.npc-profile__status-badge--alive {
  background-color: #1a4a2a;
  color: #4caf50;
  border: 1px solid #27ae6066;
}

.npc-profile__status-badge--deceased {
  background-color: #3a1a1a;
  color: #e57373;
  border: 1px solid #c0392b66;
}

.npc-profile__close {
  background: none;
  border: none;
  color: #f5e6c877;
  font-size: 1rem;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
  transition: color 0.15s, background-color 0.15s;
  font-family: inherit;
  flex-shrink: 0;
}

.npc-profile__close:hover {
  color: #f5e6c8;
  background-color: #f5e6c811;
}

/* ── Scrollable body ──────────────────────────────────────────────────────── */

.npc-profile__body {
  flex: 1;
  overflow-y: auto;
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* ── Sections ─────────────────────────────────────────────────────────────── */

.profile-section__title {
  font-size: 0.8rem;
  color: #c0392b;
  letter-spacing: 0.1em;
  margin: 0 0 10px;
  padding-bottom: 4px;
  border-bottom: 1px solid #c0392b33;
  text-transform: uppercase;
}

/* ── Basic info grid ──────────────────────────────────────────────────────── */

.profile-info-grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.profile-info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 5px 0;
  border-bottom: 1px solid #f5e6c808;
}

.profile-info-row__label {
  font-size: 0.8rem;
  color: #f5e6c866;
}

.profile-info-row__value {
  font-size: 0.875rem;
  color: #f5e6c8;
  display: flex;
  align-items: center;
  gap: 8px;
}

/* ── Martial level pips ───────────────────────────────────────────────────── */

.martial-level {
  display: flex;
  gap: 3px;
}

.martial-level__pip {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: #f5e6c822;
  border: 1px solid #f5e6c844;
}

.martial-level__pip--filled {
  background-color: #c0392b;
  border-color: #c0392b;
}

.martial-level__text {
  font-size: 0.8rem;
  color: #f5e6c8aa;
}

/* ── Trait list ───────────────────────────────────────────────────────────── */

.trait-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.trait-list__item {
  background-color: #1e2535;
  border: 1px solid #f5e6c822;
  border-radius: 12px;
  padding: 3px 10px;
  font-size: 0.8rem;
  color: #f5e6c8cc;
}

.trait-list__empty {
  font-size: 0.8rem;
  color: #f5e6c844;
}

/* ── Inner state ──────────────────────────────────────────────────────────── */

.inner-state {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.inner-state__row {
  display: flex;
  gap: 12px;
  align-items: baseline;
}

.inner-state__label {
  font-size: 0.75rem;
  color: #f5e6c855;
  white-space: nowrap;
  min-width: 60px;
}

.inner-state__value {
  font-size: 0.875rem;
  color: #f5e6c8cc;
  line-height: 1.5;
}

/* ── Relationship graph ───────────────────────────────────────────────────── */

.relationship-graph-container {
  background-color: #0d1117;
  border-radius: 6px;
  border: 1px solid #f5e6c811;
  overflow: hidden;
}

.relationship-graph {
  width: 100%;
  height: auto;
  display: block;
}

.relationship-graph__empty {
  text-align: center;
  color: #f5e6c844;
  font-size: 0.8rem;
  padding: 24px;
  margin: 0;
}

.rel-node {
  fill: #1e2535;
  stroke: #f5e6c833;
  stroke-width: 1.5;
}

.rel-node--center {
  fill: #2c1a0e;
  stroke: #c0392b;
  stroke-width: 2;
}

.rel-node--positive {
  stroke: #27ae60;
}

.rel-node--negative {
  stroke: #c0392b;
}

.rel-node-label {
  font-size: 11px;
  fill: #f5e6c8cc;
  pointer-events: none;
  font-family: 'Noto Serif SC', 'SimSun', serif;
}

.rel-node-label--center {
  font-size: 12px;
  fill: #f5e6c8;
  font-weight: 600;
}

.rel-value-label {
  font-size: 9px;
  fill: #f5e6c877;
  pointer-events: none;
}

/* ── Event history ────────────────────────────────────────────────────────── */

.event-history-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0;
}

.event-history-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 0;
  border-bottom: 1px solid #f5e6c808;
  font-size: 0.8rem;
}

.event-history-item__month {
  color: #f5e6c855;
  white-space: nowrap;
  flex-shrink: 0;
  min-width: 52px;
}

.event-history-item__title {
  color: #f5e6c8cc;
  flex: 1;
}

.event-history-list__empty {
  font-size: 0.8rem;
  color: #f5e6c844;
  padding: 4px 0;
}

/* ── Event type badge ─────────────────────────────────────────────────────── */

.event-type-badge {
  font-size: 0.7rem;
  padding: 1px 6px;
  border-radius: 8px;
  white-space: nowrap;
  flex-shrink: 0;
}

.event-type-badge--faction_conflict {
  background-color: #3a1a1a;
  color: #e57373;
  border: 1px solid #c0392b44;
}

.event-type-badge--hero_rise {
  background-color: #1a2a3a;
  color: #64b5f6;
  border: 1px solid #2980b944;
}

.event-type-badge--martial_tournament {
  background-color: #2a2a1a;
  color: #ffd54f;
  border: 1px solid #f39c1244;
}

.event-type-badge--natural_disaster {
  background-color: #1a2a1a;
  color: #81c784;
  border: 1px solid #27ae6044;
}

.event-type-badge--other {
  background-color: #1e2535;
  color: #f5e6c877;
  border: 1px solid #f5e6c822;
}

/* ── Footer ───────────────────────────────────────────────────────────────── */

.npc-profile__footer {
  padding: 14px 20px;
  border-top: 1px solid #f5e6c811;
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
}

.btn-intervention {
  background-color: #c0392b;
  border: none;
  border-radius: 4px;
  color: #f5e6c8;
  cursor: pointer;
  font-size: 0.875rem;
  padding: 8px 20px;
  letter-spacing: 0.06em;
  transition: opacity 0.15s, background-color 0.15s;
  font-family: inherit;
}

.btn-intervention:hover:not(:disabled) {
  background-color: #e74c3c;
}

.btn-intervention:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* ── Fade transition ──────────────────────────────────────────────────────── */

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
