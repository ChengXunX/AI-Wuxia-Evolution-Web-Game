import { reactive, watch } from 'vue'

// ─── Types ───────────────────────────────────────────────────────────────────

export interface PanelConfig {
  id: string
  visible: boolean
  docked: boolean
  position: { x: number; y: number }
  size: { width: number; height: number }
  dockedHeight: number
}

interface PanelState {
  [key: string]: PanelConfig
}

// ─── Constants ───────────────────────────────────────────────────────────────

const STORAGE_KEY = 'wuxia_panel_state'

const PANEL_DEFAULTS: PanelConfig[] = [
  { id: 'npc', visible: true, docked: true, position: { x: 0, y: 0 }, size: { width: 320, height: 400 }, dockedHeight: 340 },
  { id: 'eventLog', visible: true, docked: true, position: { x: 0, y: 0 }, size: { width: 320, height: 400 }, dockedHeight: 280 },
  { id: 'intervention', visible: true, docked: true, position: { x: 0, y: 0 }, size: { width: 320, height: 400 }, dockedHeight: 280 },
]

const PANEL_TITLES: Record<string, string> = {
  npc: '英雄录',
  eventLog: '风云录',
  intervention: '暗中布局',
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getDefaultPosition(): { x: number; y: number } {
  return { x: Math.max(100, window.innerWidth - 400), y: 80 }
}

function loadFromStorage(): PanelState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createDefaults()
    const parsed = JSON.parse(raw) as PanelState
    // Validate: ensure all required panel IDs exist
    const result: PanelState = {}
    for (const def of PANEL_DEFAULTS) {
      const saved = parsed[def.id]
      if (saved && typeof saved.visible === 'boolean' && typeof saved.docked === 'boolean') {
        result[def.id] = {
          ...def,
          visible: saved.visible,
          docked: saved.docked,
          position: saved.position ?? getDefaultPosition(),
          size: saved.size ?? def.size,
          dockedHeight: saved.dockedHeight ?? def.dockedHeight,
        }
      } else {
        result[def.id] = { ...def, position: getDefaultPosition() }
      }
    }
    return result
  } catch {
    return createDefaults()
  }
}

function createDefaults(): PanelState {
  const state: PanelState = {}
  const pos = getDefaultPosition()
  for (const def of PANEL_DEFAULTS) {
    state[def.id] = { ...def, position: { ...pos } }
  }
  return state
}

// ─── Module-level singleton state ────────────────────────────────────────────

const panels = reactive<PanelState>(loadFromStorage())

watch(panels, () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(panels))
  } catch {
    // Storage full or unavailable — silently ignore
  }
}, { deep: true })

// ─── Composable ──────────────────────────────────────────────────────────────

export function usePanelState() {
  function togglePanel(id: string): void {
    const panel = panels[id]
    if (panel) panel.visible = !panel.visible
  }

  function setPanelVisible(id: string, visible: boolean): void {
    const panel = panels[id]
    if (panel) panel.visible = visible
  }

  function isPanelVisible(id: string): boolean {
    return panels[id]?.visible ?? false
  }

  function setPanelDocked(id: string, docked: boolean): void {
    const panel = panels[id]
    if (panel) {
      panel.docked = docked
      if (docked) {
        // Reset position when docking (will be laid out by flex)
        panel.position = getDefaultPosition()
      }
    }
  }

  function updatePanelPosition(id: string, x: number, y: number): void {
    const panel = panels[id]
    if (panel) {
      // Clamp to viewport
      const maxX = Math.max(0, window.innerWidth - 100)
      const maxY = Math.max(0, window.innerHeight - 50)
      panel.position.x = Math.max(0, Math.min(x, maxX))
      panel.position.y = Math.max(0, Math.min(y, maxY))
    }
  }

  function updatePanelSize(id: string, width: number, height: number): void {
    const panel = panels[id]
    if (panel) {
      panel.size.width = Math.max(240, Math.min(600, width))
      panel.size.height = Math.max(200, Math.min(800, height))
    }
  }

  function updatePanelHeight(id: string, height: number): void {
    const panel = panels[id]
    if (panel) {
      panel.dockedHeight = Math.max(150, Math.min(800, height))
    }
  }

  function getPanelTitle(id: string): string {
    return PANEL_TITLES[id] ?? id
  }

  function isPanelDocked(id: string): boolean {
    return panels[id]?.docked ?? true
  }

  function getDockedPanels(): PanelConfig[] {
    return PANEL_DEFAULTS
      .filter(def => panels[def.id]?.visible && panels[def.id]?.docked)
      .map(def => panels[def.id])
  }

  function getFloatingPanels(): PanelConfig[] {
    return PANEL_DEFAULTS
      .filter(def => panels[def.id]?.visible && !panels[def.id]?.docked)
      .map(def => panels[def.id])
  }

  function hasDockedPanels(): boolean {
    return PANEL_DEFAULTS.some(def => panels[def.id]?.visible && panels[def.id]?.docked)
  }

  function resetToDefaults(): void {
    const defaults = createDefaults()
    for (const key of Object.keys(defaults)) {
      panels[key] = defaults[key]
    }
  }

  return {
    panels,
    togglePanel,
    setPanelVisible,
    isPanelVisible,
    setPanelDocked,
    isPanelDocked,
    updatePanelPosition,
    updatePanelSize,
    updatePanelHeight,
    getPanelTitle,
    getDockedPanels,
    getFloatingPanels,
    hasDockedPanels,
    resetToDefaults,
  }
}
