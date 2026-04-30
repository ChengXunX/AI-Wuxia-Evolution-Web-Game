/**
 * InterventionPanel.vue component tests
 * Tests:
 *   - 13.1: NPC command input with character limit
 *   - 13.2: Event intervention input with character limit
 *   - 13.3: Remaining interventions display
 *   - 13.4: Exhausted notice and disabled submit
 *   - 13.5: Intervention history list
 *   - 13.6: Character limit enforcement, intervention cap
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import InterventionPanel from './InterventionPanel.vue'
import { useGameStore } from '../store/gameStore'
import type { WorldState, Faction, NPC, PlayerIntervention } from '../types'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeFaction(overrides: Partial<Faction> = {}): Faction {
  return {
    id: 'faction-1',
    name: '峨眉派',
    philosophy: '慈悲为怀',
    region: '四川',
    prestige: 60,
    status: 'normal',
    memberIds: [],
    leaderNpcId: null,
    foundedMonth: 1,
    dissolvedMonth: null,
    ...overrides,
  }
}

function makeNPC(overrides: Partial<NPC> = {}): NPC {
  return {
    id: 'npc-1',
    name: '张三丰',
    factionId: 'faction-1',
    martialLevel: 8,
    traits: ['沉稳', '仁慈', '睿智'],
    innerState: { goal: '传道授业', emotion: '平静', attitudes: {} },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
    ...overrides,
  }
}

function makeWorldState(
  factions: Record<string, Faction> = {},
  npcs: Record<string, NPC> = {},
  overrides: Partial<WorldState> = {},
): WorldState {
  return {
    currentMonth: 5,
    factions,
    npcs,
    interventionsThisMonth: 0,
    speed: 'medium',
    isPaused: false,
    version: '1.0.0',
    ...overrides,
  }
}

function makeIntervention(overrides: Partial<PlayerIntervention> = {}): PlayerIntervention {
  return {
    id: 'int-1',
    month: 5,
    type: 'npc_command',
    targetNpcId: 'npc-1',
    content: '暗中联络武当派',
    appliedMonth: 5,
    ...overrides,
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('InterventionPanel', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  // ── 13.3: Remaining interventions display ──────────────────────────────────

  it('shows remaining interventions count (2/2 when none used)', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      { 'faction-1': makeFaction() },
      { 'npc-1': makeNPC() },
    )

    const wrapper = mount(InterventionPanel)
    expect(wrapper.text()).toContain('本月余 2 次出手')
  })

  it('shows remaining interventions count (1/2 when one used)', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      { 'faction-1': makeFaction() },
      { 'npc-1': makeNPC() },
    )
    store.interventions = [makeIntervention({ id: 'int-1', month: 5 })]

    const wrapper = mount(InterventionPanel)
    expect(wrapper.text()).toContain('本月余 1 次出手')
  })

  it('shows remaining interventions count (0/2 when two used)', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      { 'faction-1': makeFaction() },
      { 'npc-1': makeNPC() },
    )
    store.interventions = [
      makeIntervention({ id: 'int-1', month: 5 }),
      makeIntervention({ id: 'int-2', month: 5 }),
    ]

    const wrapper = mount(InterventionPanel)
    expect(wrapper.text()).toContain('本月余 0 次出手')
  })

  // ── 13.1: NPC command input ────────────────────────────────────────────────

  it('shows NPC search input with placeholder', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      { 'faction-1': makeFaction() },
      {
        'npc-1': makeNPC({ id: 'npc-1', name: '张三丰', status: 'alive' }),
        'npc-2': makeNPC({ id: 'npc-2', name: '令狐冲', status: 'alive' }),
        'npc-3': makeNPC({ id: 'npc-3', name: '已故侠客', status: 'deceased' }),
      },
    )

    const wrapper = mount(InterventionPanel)

    const searchInput = wrapper.find('.npc-search-input')
    expect(searchInput.exists()).toBe(true)
    expect((searchInput.element as HTMLInputElement).placeholder).toBe('以名寻人…')
  })

  it('shows real-time character count for NPC command', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState({}, { 'npc-1': makeNPC() })

    const wrapper = mount(InterventionPanel)

    const textarea = wrapper.find('#npc-command')
    await textarea.setValue('测试指令')

    expect(wrapper.text()).toContain('4 / 200')
  })

  it('disables submit when no NPC is selected', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState({}, { 'npc-1': makeNPC() })

    const wrapper = mount(InterventionPanel)

    await wrapper.find('#npc-command').setValue('测试指令')

    const submitBtn = wrapper.find('.btn-submit')
    expect(submitBtn.attributes('disabled')).toBeDefined()
  })

  it('disables submit when command is empty', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState({}, { 'npc-1': makeNPC() })

    const wrapper = mount(InterventionPanel)

    // Type NPC name in search to trigger dropdown, then select via mousedown
    await wrapper.find('.npc-search-input').setValue('张三丰')
    await wrapper.vm.$nextTick()
    const dropdownItem = wrapper.find('.npc-dropdown-item')
    if (dropdownItem.exists()) {
      await dropdownItem.trigger('mousedown')
    }

    const submitBtn = wrapper.find('.btn-submit')
    expect(submitBtn.attributes('disabled')).toBeDefined()
  })

  it('enables submit when NPC is selected and command is non-empty', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState({}, { 'npc-1': makeNPC() })

    const wrapper = mount(InterventionPanel)

    // Select NPC via search dropdown
    await wrapper.find('.npc-search-input').setValue('张三丰')
    await wrapper.vm.$nextTick()
    const dropdownItem = wrapper.find('.npc-dropdown-item')
    if (dropdownItem.exists()) {
      await dropdownItem.trigger('mousedown')
    }
    await wrapper.find('#npc-command').setValue('暗中联络武当派')

    const submitBtn = wrapper.find('.btn-submit')
    expect(submitBtn.attributes('disabled')).toBeUndefined()
  })

  it('submits NPC command and clears input', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState({}, { 'npc-1': makeNPC() })

    const wrapper = mount(InterventionPanel)

    // Select NPC via search dropdown
    await wrapper.find('.npc-search-input').setValue('张三丰')
    await wrapper.vm.$nextTick()
    const dropdownItem = wrapper.find('.npc-dropdown-item')
    if (dropdownItem.exists()) {
      await dropdownItem.trigger('mousedown')
    }
    await wrapper.find('#npc-command').setValue('暗中联络武当派')
    await wrapper.find('.btn-submit').trigger('click')

    // Command should be cleared
    expect((wrapper.find('#npc-command').element as HTMLTextAreaElement).value).toBe('')
    // Intervention should be recorded
    expect(store.interventions).toHaveLength(1)
    expect(store.interventions[0].type).toBe('npc_command')
    expect(store.interventions[0].content).toBe('暗中联络武当派')
  })

  // ── 13.2: Event intervention input ─────────────────────────────────────────

  it('shows real-time character count for event prompt', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState()

    const wrapper = mount(InterventionPanel)

    // Switch to event tab
    const tabs = wrapper.findAll('.intervention-panel__tab')
    await tabs[1].trigger('click')

    await wrapper.find('#event-prompt').setValue('干预提示文本')

    expect(wrapper.text()).toContain('6 / 200')
  })

  it('disables event submit when prompt is empty', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState()

    const wrapper = mount(InterventionPanel)

    await wrapper.findAll('.intervention-panel__tab')[1].trigger('click')

    const submitBtn = wrapper.find('.btn-submit')
    expect(submitBtn.attributes('disabled')).toBeDefined()
  })

  it('submits event intervention and clears input', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState()

    const wrapper = mount(InterventionPanel)

    await wrapper.findAll('.intervention-panel__tab')[1].trigger('click')
    await wrapper.find('#event-prompt').setValue('让武林大会提前召开')
    await wrapper.find('.btn-submit').trigger('click')

    expect((wrapper.find('#event-prompt').element as HTMLTextAreaElement).value).toBe('')
    expect(store.interventions).toHaveLength(1)
    expect(store.interventions[0].type).toBe('event_intervention')
    expect(store.interventions[0].content).toBe('让武林大会提前召开')
  })

  // ── 13.4: Exhausted notice ─────────────────────────────────────────────────

  it('shows exhausted notice when interventions are used up', () => {
    const store = useGameStore()
    store.worldState = makeWorldState()
    store.interventions = [
      makeIntervention({ id: 'int-1', month: 5 }),
      makeIntervention({ id: 'int-2', month: 5 }),
    ]

    const wrapper = mount(InterventionPanel)

    expect(wrapper.find('.intervention-panel__exhausted').exists()).toBe(true)
    expect(wrapper.text()).toContain('本月出手次数已尽')
  })

  it('disables submit button when interventions are exhausted', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState({}, { 'npc-1': makeNPC() })
    store.interventions = [
      makeIntervention({ id: 'int-1', month: 5 }),
      makeIntervention({ id: 'int-2', month: 5 }),
    ]

    const wrapper = mount(InterventionPanel)

    // Select NPC via search dropdown
    await wrapper.find('.npc-search-input').setValue('张三丰')
    await wrapper.vm.$nextTick()
    const dropdownItem = wrapper.find('.npc-dropdown-item')
    if (dropdownItem.exists()) {
      await dropdownItem.trigger('mousedown')
    }
    await wrapper.find('#npc-command').setValue('测试指令')

    const submitBtn = wrapper.find('.btn-submit')
    expect(submitBtn.attributes('disabled')).toBeDefined()
  })

  it('does not show exhausted notice when interventions remain', () => {
    const store = useGameStore()
    store.worldState = makeWorldState()
    store.interventions = [makeIntervention({ id: 'int-1', month: 5 })]

    const wrapper = mount(InterventionPanel)

    expect(wrapper.find('.intervention-panel__exhausted').exists()).toBe(false)
  })

  // ── 13.5: Intervention history ─────────────────────────────────────────────

  it('shows intervention history sorted by month descending', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      { 'npc-1': makeNPC({ id: 'npc-1', name: '张三丰' }) },
    )
    store.interventions = [
      makeIntervention({ id: 'int-1', month: 3, content: '早期干预' }),
      makeIntervention({ id: 'int-2', month: 7, content: '最新干预' }),
      makeIntervention({ id: 'int-3', month: 5, content: '中期干预' }),
    ]

    const wrapper = mount(InterventionPanel)

    // Switch to history tab
    await wrapper.findAll('.intervention-panel__tab')[2].trigger('click')

    const items = wrapper.findAll('.history-item')
    expect(items).toHaveLength(3)
    expect(items[0].text()).toContain('第 7 月')
    expect(items[0].text()).toContain('最新干预')
    expect(items[1].text()).toContain('第 5 月')
    expect(items[2].text()).toContain('第 3 月')
  })

  it('shows empty message when no intervention history', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState()

    const wrapper = mount(InterventionPanel)

    await wrapper.findAll('.intervention-panel__tab')[2].trigger('click')

    expect(wrapper.text()).toContain('尚无布局痕迹')
  })

  it('shows applied month badge on history items', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState()
    store.interventions = [makeIntervention()]

    const wrapper = mount(InterventionPanel)

    await wrapper.findAll('.intervention-panel__tab')[2].trigger('click')

    expect(wrapper.find('.history-item__badge').text()).toBe('第 5 月生效')
  })

  it('shows target NPC name in history for NPC commands', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      { 'npc-1': makeNPC({ id: 'npc-1', name: '张三丰' }) },
    )
    store.interventions = [
      makeIntervention({ type: 'npc_command', targetNpcId: 'npc-1' }),
    ]

    const wrapper = mount(InterventionPanel)

    await wrapper.findAll('.intervention-panel__tab')[2].trigger('click')

    expect(wrapper.text()).toContain('目标：张三丰')
  })

  // ── Pre-selected NPC ───────────────────────────────────────────────────────

  it('pre-selects NPC when preSelectedNpcId prop is provided', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      { 'npc-1': makeNPC({ id: 'npc-1', name: '张三丰' }) },
    )

    const wrapper = mount(InterventionPanel, {
      props: { preSelectedNpcId: 'npc-1' },
    })

    // Should show the selected NPC display
    const selectedDisplay = wrapper.find('.npc-selected-display')
    expect(selectedDisplay.exists()).toBe(true)
    expect(selectedDisplay.text()).toContain('张三丰')
  })
})
