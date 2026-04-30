<template>
  <!-- Docked mode: header + content + resize handle -->
  <div
    v-if="docked"
    class="draggable-panel draggable-panel--docked"
    :style="dockedStyle"
  >
    <div
      class="draggable-panel__header"
      @pointerdown="onDockDragStart"
    >
      <span class="draggable-panel__grip" v-tooltip="'拖拽移出侧栏'">⣿</span>
      <span class="draggable-panel__title">{{ title }}</span>
      <button
        class="draggable-panel__float-btn"
        @click.stop="$emit('toggle-dock')"
        v-tooltip="'拖出为浮动面板'"
      >
        ▾
      </button>
    </div>
    <div class="draggable-panel__body">
      <slot />
    </div>
    <!-- Docked resize handle (bottom edge) -->
    <div
      class="draggable-panel__resize-handle draggable-panel__resize-handle--bottom"
      @pointerdown="onDockResizeStart"
      v-tooltip="'拖拽调整面板高度'"
    />
  </div>

  <!-- Floating mode: draggable panel with header -->
  <div
    v-else
    class="draggable-panel draggable-panel--floating"
    :class="{ 'draggable-panel--dragging': isDragging }"
    :style="floatingStyle"
  >
    <div
      class="draggable-panel__header"
      @pointerdown="onDragStart"
    >
      <span class="draggable-panel__grip" v-tooltip="'拖拽移动面板'">⣿</span>
      <span class="draggable-panel__title">{{ title }}</span>
      <button
        class="draggable-panel__dock-btn"
        @click.stop="$emit('toggle-dock')"
        v-tooltip="'归位到侧栏'"
      >
        ◀
      </button>
    </div>
    <div class="draggable-panel__body">
      <slot />
    </div>
    <!-- Floating resize handle (bottom-right corner) -->
    <div
      class="draggable-panel__resize-handle"
      @pointerdown="onResizeStart"
      v-tooltip="'拖拽调整面板大小'"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue'

// ─── Props & Emits ───────────────────────────────────────────────────────────

const props = defineProps<{
  panelId: string
  docked: boolean
  title: string
  position: { x: number; y: number }
  size?: { width: number; height: number }
  dockedHeight?: number
}>()

const emit = defineEmits<{
  'toggle-dock': []
  'update-position': [x: number, y: number]
  'update-size': [width: number, height: number]
  'update-docked-height': [height: number]
  'undock-and-drag': [x: number, y: number]
}>()

// ─── Drag state ──────────────────────────────────────────────────────────────

const isDragging = ref(false)
let startX = 0
let startY = 0
let startPosX = 0
let startPosY = 0

// ─── Resize state ────────────────────────────────────────────────────────────

const isResizing = ref(false)
let resizeStartX = 0
let resizeStartY = 0
let resizeStartW = 0
let resizeStartH = 0

const MIN_W = 240
const MIN_H = 200
const MAX_W = 600
const MAX_H = 800
const DOCKED_MIN_H = 150
const DOCKED_MAX_H = 800

// ─── Computed ────────────────────────────────────────────────────────────────

const panelWidth = computed(() => props.size?.width ?? 320)
const panelHeight = computed(() => props.size?.height ?? 400)
const dockedH = computed(() => props.dockedHeight ?? 400)

const floatingStyle = computed(() => ({
  position: 'fixed' as const,
  left: props.position.x + 'px',
  top: props.position.y + 'px',
  width: panelWidth.value + 'px',
  height: panelHeight.value + 'px',
  zIndex: (isDragging.value || isResizing.value) ? 600 : 500,
}))

const dockedStyle = computed(() => ({
  height: dockedH.value + 'px',
  flexShrink: '0' as const,
}))

// ─── Docked drag → undock ────────────────────────────────────────────────────

function onDockDragStart(e: PointerEvent): void {
  if (e.button !== 0) return
  // Undock and start floating drag from current sidebar position
  const header = e.currentTarget as HTMLElement
  const panelRect = header.closest('.draggable-panel')?.getBoundingClientRect()
  if (panelRect) {
    emit('undock-and-drag', panelRect.left, panelRect.top)
  }
}

// ─── Docked resize (bottom edge) ─────────────────────────────────────────────

function onDockResizeStart(e: PointerEvent): void {
  if (e.button !== 0) return
  e.preventDefault()
  e.stopPropagation()
  isResizing.value = true
  resizeStartY = e.clientY
  resizeStartH = dockedH.value

  const el = e.currentTarget as HTMLElement
  el.setPointerCapture(e.pointerId)
  el.addEventListener('pointermove', onDockResizeMove)
  el.addEventListener('pointerup', onDockResizeEnd)
}

function onDockResizeMove(e: PointerEvent): void {
  if (!isResizing.value) return
  const dy = e.clientY - resizeStartY
  const newH = Math.max(DOCKED_MIN_H, Math.min(DOCKED_MAX_H, resizeStartH + dy))
  emit('update-docked-height', newH)
}

function onDockResizeEnd(e: PointerEvent): void {
  isResizing.value = false
  const el = e.currentTarget as HTMLElement
  el.releasePointerCapture(e.pointerId)
  el.removeEventListener('pointermove', onDockResizeMove)
  el.removeEventListener('pointerup', onDockResizeEnd)
}

// ─── Floating drag ───────────────────────────────────────────────────────────

function onDragStart(e: PointerEvent): void {
  if (e.button !== 0) return
  // Don't start drag when clicking buttons or interactive elements
  const target = e.target as HTMLElement
  if (target.closest('button, input, select, a')) return
  isDragging.value = true
  startX = e.clientX
  startY = e.clientY
  startPosX = props.position.x
  startPosY = props.position.y

  const el = e.currentTarget as HTMLElement
  el.setPointerCapture(e.pointerId)
  el.addEventListener('pointermove', onDragMove)
  el.addEventListener('pointerup', onDragEnd)
}

function onDragMove(e: PointerEvent): void {
  if (!isDragging.value) return
  const dx = e.clientX - startX
  const dy = e.clientY - startY
  const newX = startPosX + dx
  const newY = startPosY + dy

  const maxX = Math.max(0, window.innerWidth - 100)
  const maxY = Math.max(0, window.innerHeight - 50)
  const clampedX = Math.max(0, Math.min(newX, maxX))
  const clampedY = Math.max(0, Math.min(newY, maxY))

  emit('update-position', clampedX, clampedY)
}

function onDragEnd(e: PointerEvent): void {
  isDragging.value = false
  const el = e.currentTarget as HTMLElement
  el.releasePointerCapture(e.pointerId)
  el.removeEventListener('pointermove', onDragMove)
  el.removeEventListener('pointerup', onDragEnd)
}

// ─── Floating resize (bottom-right corner) ───────────────────────────────────

function onResizeStart(e: PointerEvent): void {
  if (e.button !== 0) return
  e.preventDefault()
  e.stopPropagation()
  isResizing.value = true
  resizeStartX = e.clientX
  resizeStartY = e.clientY
  resizeStartW = panelWidth.value
  resizeStartH = panelHeight.value

  const el = e.currentTarget as HTMLElement
  el.setPointerCapture(e.pointerId)
  el.addEventListener('pointermove', onResizeMove)
  el.addEventListener('pointerup', onResizeEnd)
}

function onResizeMove(e: PointerEvent): void {
  if (!isResizing.value) return
  const dx = e.clientX - resizeStartX
  const dy = e.clientY - resizeStartY
  const newW = Math.max(MIN_W, Math.min(MAX_W, resizeStartW + dx))
  const newH = Math.max(MIN_H, Math.min(MAX_H, resizeStartH + dy))
  emit('update-size', newW, newH)
}

function onResizeEnd(e: PointerEvent): void {
  isResizing.value = false
  const el = e.currentTarget as HTMLElement
  el.releasePointerCapture(e.pointerId)
  el.removeEventListener('pointermove', onResizeMove)
  el.removeEventListener('pointerup', onResizeEnd)
}

onUnmounted(() => {
  isDragging.value = false
  isResizing.value = false
})
</script>

<style scoped>
/* ── Shared ───────────────────────────────────────────────────────────────── */

.draggable-panel {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
}

/* ── Docked mode (水墨面板) ───────────────────────────────────────────────── */

.draggable-panel--docked {
  background-color: #0f0d0a;
  min-height: 0;
}

/* ── Floating mode (宣纸浮动面板) ─────────────────────────────────────────── */

.draggable-panel--floating {
  background: linear-gradient(180deg, #1a1510 0%, #1e1812 50%, #1a1510 100%);
  border: 1px solid #c9b89622;
  box-shadow:
    0 8px 32px rgba(0, 0, 0, 0.6),
    inset 0 0 20px rgba(0, 0, 0, 0.1);
  transition: box-shadow 0.2s;
}

.draggable-panel--floating.draggable-panel--dragging {
  box-shadow:
    0 12px 48px rgba(0, 0, 0, 0.8),
    inset 0 0 20px rgba(0, 0, 0, 0.1),
    0 0 1px #c9b89633;
  cursor: grabbing;
}

/* ── Header (shared) ──────────────────────────────────────────────────────── */

.draggable-panel__header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 12px;
  background: linear-gradient(90deg, #12100c 0%, #1a1510 50%, #12100c 100%);
  border-bottom: 1px solid #c9b89612;
  cursor: grab;
  user-select: none;
  flex-shrink: 0;
  position: relative;
}

/* 底部云纹 */
.draggable-panel__header::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 10%;
  right: 10%;
  height: 1px;
  background: linear-gradient(90deg, transparent, #c0392b1a, transparent);
}

.draggable-panel--dragging .draggable-panel__header {
  cursor: grabbing;
}

.draggable-panel__grip {
  font-size: 0.7rem;
  color: #c9b89633;
  letter-spacing: -2px;
  line-height: 1;
}

.draggable-panel__title {
  flex: 1;
  font-size: 0.85rem;
  color: var(--cinnabar, #c0392b);
  letter-spacing: 0.08em;
  font-family: 'Ma Shan Zheng', serif;
}

.draggable-panel__float-btn,
.draggable-panel__dock-btn {
  background: none;
  border: none;
  color: #c9b89644;
  font-size: 0.75rem;
  cursor: pointer;
  padding: 2px 6px;
  transition: color 0.15s, background-color 0.15s;
  line-height: 1;
}

.draggable-panel__float-btn:hover,
.draggable-panel__dock-btn:hover {
  color: var(--cinnabar, #c0392b);
  background-color: #c0392b0a;
}

/* ── Body (shared) ────────────────────────────────────────────────────────── */

.draggable-panel__body {
  flex: 1;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* ── Resize handles (山水纹) ──────────────────────────────────────────────── */

.draggable-panel__resize-handle {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 16px;
  height: 16px;
  cursor: nwse-resize;
  z-index: 10;
  background:
    linear-gradient(
      135deg,
      transparent 0%, transparent 40%,
      #c9b89622 40%, #c9b89622 45%,
      transparent 45%, transparent 55%,
      #c9b89622 55%, #c9b89622 60%,
      transparent 60%, transparent 70%,
      #c9b89622 70%, #c9b89622 75%,
      transparent 75%
    );
  transition: background-color 0.15s;
}

.draggable-panel__resize-handle:hover {
  background-color: #c9b89608;
  background-image:
    linear-gradient(
      135deg,
      transparent 0%, transparent 40%,
      #c9b89644 40%, #c9b89644 45%,
      transparent 45%, transparent 55%,
      #c9b89644 55%, #c9b89644 60%,
      transparent 60%, transparent 70%,
      #c9b89644 70%, #c9b89644 75%,
      transparent 75%
    );
}

/* Bottom resize handle for docked panels */
.draggable-panel__resize-handle--bottom {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  height: 5px;
  cursor: ns-resize;
  background: linear-gradient(
    to bottom,
    transparent 0%,
    #c9b89611 30%,
    #c0392b22 50%,
    #c9b89611 70%,
    transparent 100%
  );
}

.draggable-panel__resize-handle--bottom:hover {
  background: linear-gradient(
    to bottom,
    transparent 0%,
    #c9b89622 30%,
    #c0392b44 50%,
    #c9b89622 70%,
    transparent 100%
  );
}
</style>
