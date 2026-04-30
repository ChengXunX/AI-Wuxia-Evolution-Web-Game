/**
 * NPCPanel.vue + NPCProfile.vue component tests
 * Tests:
 *   - NPC list shows all NPCs
 *   - Search filters NPCs by name
 *   - Faction filter shows only NPCs from that faction
 *   - Status filter shows only alive/deceased NPCs
 *   - Clicking an NPC opens the profile modal
 *   - Event list in profile is sorted by month descending
 *   - Relationship graph shows correct number of relationship lines
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import NPCPanel from './NPCPanel.vue'
import NPCProfile from './NPCProfile.vue'
import { useGameStore } from '../store/gameStore'
import type { WorldState, GameEvent, Faction, NPC } from '../types'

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
): WorldState {
  return {
    currentMonth: 12,
    factions,
    npcs,
    interventionsThisMonth: 0,
    speed: 'medium',
    isPaused: false,
    version: '1.0.0',
  }
}

function makeEvent(overrides: Partial<GameEvent> = {}): GameEvent {
  return {
    id: 'event-1',
    month: 10,
    title: '武林大会',
    description: '各派高手齐聚华山，共商武林大事。',
    type: 'martial_tournament',
    involvedNpcIds: ['npc-1'],
    involvedFactionIds: ['faction-1'],
    prestigeChanges: {},
    isPlayerIntervention: false,
    ...overrides,
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('NPCPanel', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  // ── 11.1: NPC list shows all NPCs ─────────────────────────────────────────

  it('shows all NPCs in the list', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      { 'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派' }) },
      {
        'npc-1': makeNPC({ id: 'npc-1', name: '张三丰' }),
        'npc-2': makeNPC({ id: 'npc-2', name: '令狐冲' }),
        'npc-3': makeNPC({ id: 'npc-3', name: '郭靖' }),
      },
    )

    const wrapper = mount(NPCPanel)

    const items = wrapper.findAll('.npc-list__item')
    expect(items).toHaveLength(3)
  })

  it('shows NPC name, faction, martial level, and status in each item', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      { 'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派' }) },
      {
        'npc-1': makeNPC({
          id: 'npc-1',
          name: '张三丰',
          factionId: 'faction-1',
          martialLevel: 9,
          status: 'alive',
        }),
      },
    )

    const wrapper = mount(NPCPanel)

    const text = wrapper.text()
    expect(text).toContain('张三丰')
    expect(text).toContain('峨眉派')
    expect(text).toContain('第 9 层')
    expect(text).toContain('在世')
  })

  it('shows empty message when no NPCs exist', () => {
    const store = useGameStore()
    store.worldState = makeWorldState()

    const wrapper = mount(NPCPanel)

    expect(wrapper.find('.npc-list__empty').exists()).toBe(true)
  })

  it('shows NPC count in header', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      {
        'npc-1': makeNPC({ id: 'npc-1', name: '张三丰' }),
        'npc-2': makeNPC({ id: 'npc-2', name: '令狐冲' }),
      },
    )

    const wrapper = mount(NPCPanel)

    expect(wrapper.text()).toContain('2 / 2')
  })

  // ── 11.2: Search filters NPCs by name ─────────────────────────────────────

  it('filters NPCs by name search (case-insensitive)', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      {
        'npc-1': makeNPC({ id: 'npc-1', name: '张三丰' }),
        'npc-2': makeNPC({ id: 'npc-2', name: '令狐冲' }),
        'npc-3': makeNPC({ id: 'npc-3', name: '张无忌' }),
      },
    )

    const wrapper = mount(NPCPanel)

    const searchInput = wrapper.find('.npc-panel__search-input')
    await searchInput.setValue('张')

    const items = wrapper.findAll('.npc-list__item')
    expect(items).toHaveLength(2)
    expect(wrapper.text()).toContain('张三丰')
    expect(wrapper.text()).toContain('张无忌')
    expect(wrapper.text()).not.toContain('令狐冲')
  })

  it('shows all NPCs when search is cleared', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      {
        'npc-1': makeNPC({ id: 'npc-1', name: '张三丰' }),
        'npc-2': makeNPC({ id: 'npc-2', name: '令狐冲' }),
      },
    )

    const wrapper = mount(NPCPanel)

    const searchInput = wrapper.find('.npc-panel__search-input')
    await searchInput.setValue('张')
    expect(wrapper.findAll('.npc-list__item')).toHaveLength(1)

    await searchInput.setValue('')
    expect(wrapper.findAll('.npc-list__item')).toHaveLength(2)
  })

  it('shows empty message when search matches no NPCs', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      {
        'npc-1': makeNPC({ id: 'npc-1', name: '张三丰' }),
      },
    )

    const wrapper = mount(NPCPanel)

    await wrapper.find('.npc-panel__search-input').setValue('不存在的人')

    expect(wrapper.find('.npc-list__empty').exists()).toBe(true)
  })

  // ── 11.1: Faction filter ───────────────────────────────────────────────────

  it('filters NPCs by faction', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {
        'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派' }),
        'faction-2': makeFaction({ id: 'faction-2', name: '武当派' }),
      },
      {
        'npc-1': makeNPC({ id: 'npc-1', name: '张三丰', factionId: 'faction-1' }),
        'npc-2': makeNPC({ id: 'npc-2', name: '令狐冲', factionId: 'faction-2' }),
        'npc-3': makeNPC({ id: 'npc-3', name: '郭靖', factionId: 'faction-1' }),
      },
    )

    const wrapper = mount(NPCPanel)

    const select = wrapper.find('select[aria-label="按门派筛选"]')
    await select.setValue('faction-1')

    const items = wrapper.findAll('.npc-list__item')
    expect(items).toHaveLength(2)
    expect(wrapper.text()).toContain('张三丰')
    expect(wrapper.text()).toContain('郭靖')
    expect(wrapper.text()).not.toContain('令狐冲')
  })

  it('shows wandering cultivators when wanderer filter is selected', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      { 'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派' }) },
      {
        'npc-1': makeNPC({ id: 'npc-1', name: '张三丰', factionId: 'faction-1' }),
        'npc-2': makeNPC({ id: 'npc-2', name: '独孤求败', factionId: null }),
      },
    )

    const wrapper = mount(NPCPanel)

    const select = wrapper.find('select[aria-label="按门派筛选"]')
    await select.setValue('__wanderer__')

    const items = wrapper.findAll('.npc-list__item')
    expect(items).toHaveLength(1)
    expect(wrapper.text()).toContain('独孤求败')
  })

  // ── 11.1: Status filter ────────────────────────────────────────────────────

  it('filters to show only alive NPCs', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      {
        'npc-1': makeNPC({ id: 'npc-1', name: '张三丰', status: 'alive' }),
        'npc-2': makeNPC({ id: 'npc-2', name: '令狐冲', status: 'deceased' }),
        'npc-3': makeNPC({ id: 'npc-3', name: '郭靖', status: 'alive' }),
      },
    )

    const wrapper = mount(NPCPanel)

    const select = wrapper.find('select[aria-label="按状态筛选"]')
    await select.setValue('alive')

    const items = wrapper.findAll('.npc-list__item')
    expect(items).toHaveLength(2)
    expect(wrapper.text()).toContain('张三丰')
    expect(wrapper.text()).toContain('郭靖')
    expect(wrapper.text()).not.toContain('令狐冲')
  })

  it('filters to show only deceased NPCs', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      {
        'npc-1': makeNPC({ id: 'npc-1', name: '张三丰', status: 'alive' }),
        'npc-2': makeNPC({ id: 'npc-2', name: '令狐冲', status: 'deceased' }),
      },
    )

    const wrapper = mount(NPCPanel)

    const select = wrapper.find('select[aria-label="按状态筛选"]')
    await select.setValue('deceased')

    const items = wrapper.findAll('.npc-list__item')
    expect(items).toHaveLength(1)
    expect(wrapper.text()).toContain('令狐冲')
    expect(wrapper.text()).not.toContain('张三丰')
  })

  it('shows all NPCs when status filter is "all"', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      {
        'npc-1': makeNPC({ id: 'npc-1', name: '张三丰', status: 'alive' }),
        'npc-2': makeNPC({ id: 'npc-2', name: '令狐冲', status: 'deceased' }),
      },
    )

    const wrapper = mount(NPCPanel)

    const select = wrapper.find('select[aria-label="按状态筛选"]')
    await select.setValue('all')

    expect(wrapper.findAll('.npc-list__item')).toHaveLength(2)
  })

  // ── 11.3: Clicking an NPC opens the profile modal ─────────────────────────

  it('opens NPC profile modal when an NPC item is clicked', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      { 'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派' }) },
      {
        'npc-1': makeNPC({ id: 'npc-1', name: '张三丰', factionId: 'faction-1' }),
      },
    )

    const wrapper = mount(NPCPanel)

    expect(wrapper.find('.npc-profile-overlay').exists()).toBe(false)

    await wrapper.find('.npc-list__item').trigger('click')

    expect(wrapper.find('.npc-profile-overlay').exists()).toBe(true)
    expect(wrapper.find('.npc-profile__name').text()).toBe('张三丰')
  })

  it('closes profile modal when close button is clicked', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      { 'npc-1': makeNPC({ id: 'npc-1', name: '张三丰' }) },
    )

    const wrapper = mount(NPCPanel)

    await wrapper.find('.npc-list__item').trigger('click')
    expect(wrapper.find('.npc-profile-overlay').exists()).toBe(true)

    await wrapper.find('.npc-profile__close').trigger('click')
    expect(wrapper.find('.npc-profile-overlay').exists()).toBe(false)
  })
})

// ─── NPCProfile tests ─────────────────────────────────────────────────────────

describe('NPCProfile', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  // ── 11.5: Event list sorted by month descending ────────────────────────────

  it('shows event history sorted by month descending', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      { 'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派' }) },
      {
        'npc-1': makeNPC({
          id: 'npc-1',
          name: '张三丰',
          eventHistory: ['event-1', 'event-2', 'event-3'],
        }),
      },
    )
    store.events = [
      makeEvent({ id: 'event-1', month: 5, title: '早期事件', involvedNpcIds: ['npc-1'] }),
      makeEvent({ id: 'event-2', month: 12, title: '最新事件', involvedNpcIds: ['npc-1'] }),
      makeEvent({ id: 'event-3', month: 8, title: '中期事件', involvedNpcIds: ['npc-1'] }),
    ]

    const npc = store.worldState.npcs['npc-1']
    const wrapper = mount(NPCProfile, {
      props: { npc },
    })

    const items = wrapper.findAll('.event-history-item')
    expect(items).toHaveLength(3)

    // First item should be the most recent (month 12)
    expect(items[0].text()).toContain('第 12 月')
    expect(items[0].text()).toContain('最新事件')

    // Second item should be month 8
    expect(items[1].text()).toContain('第 8 月')
    expect(items[1].text()).toContain('中期事件')

    // Third item should be month 5
    expect(items[2].text()).toContain('第 5 月')
    expect(items[2].text()).toContain('早期事件')
  })

  it('shows only events the NPC participated in', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      {
        'npc-1': makeNPC({ id: 'npc-1', name: '张三丰', eventHistory: ['event-1'] }),
      },
    )
    store.events = [
      makeEvent({ id: 'event-1', month: 10, title: '张三丰的事件', involvedNpcIds: ['npc-1'] }),
      makeEvent({ id: 'event-2', month: 9, title: '其他人的事件', involvedNpcIds: ['npc-2'] }),
    ]

    const npc = store.worldState.npcs['npc-1']
    const wrapper = mount(NPCProfile, { props: { npc } })

    const items = wrapper.findAll('.event-history-item')
    expect(items).toHaveLength(1)
    expect(wrapper.text()).toContain('张三丰的事件')
    expect(wrapper.text()).not.toContain('其他人的事件')
  })

  it('shows empty message when NPC has no event history', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      { 'npc-1': makeNPC({ id: 'npc-1', name: '张三丰', eventHistory: [] }) },
    )

    const npc = store.worldState.npcs['npc-1']
    const wrapper = mount(NPCProfile, { props: { npc } })

    expect(wrapper.find('.event-history-list__empty').exists()).toBe(true)
  })

  // ── 11.4: Relationship graph shows correct number of lines ────────────────

  it('shows correct number of relationship lines in the graph', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      {
        'npc-1': makeNPC({
          id: 'npc-1',
          name: '张三丰',
          relationships: {
            'npc-2': 80,
            'npc-3': -50,
            'npc-4': 30,
          },
        }),
        'npc-2': makeNPC({ id: 'npc-2', name: '令狐冲' }),
        'npc-3': makeNPC({ id: 'npc-3', name: '岳不群' }),
        'npc-4': makeNPC({ id: 'npc-4', name: '郭靖' }),
      },
    )

    const npc = store.worldState.npcs['npc-1']
    const wrapper = mount(NPCProfile, { props: { npc } })

    const lines = wrapper.findAll('.rel-line')
    expect(lines).toHaveLength(3)
  })

  it('shows green lines for positive relationships', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      {
        'npc-1': makeNPC({
          id: 'npc-1',
          name: '张三丰',
          relationships: { 'npc-2': 75 },
        }),
        'npc-2': makeNPC({ id: 'npc-2', name: '令狐冲' }),
      },
    )

    const npc = store.worldState.npcs['npc-1']
    const wrapper = mount(NPCProfile, { props: { npc } })

    const line = wrapper.find('.rel-line')
    expect(line.attributes('stroke')).toBe('#27ae60')
  })

  it('shows red lines for negative relationships', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      {
        'npc-1': makeNPC({
          id: 'npc-1',
          name: '张三丰',
          relationships: { 'npc-2': -60 },
        }),
        'npc-2': makeNPC({ id: 'npc-2', name: '岳不群' }),
      },
    )

    const npc = store.worldState.npcs['npc-1']
    const wrapper = mount(NPCProfile, { props: { npc } })

    const line = wrapper.find('.rel-line')
    expect(line.attributes('stroke')).toBe('#c0392b')
  })

  it('shows no relationship graph when NPC has no relationships', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      { 'npc-1': makeNPC({ id: 'npc-1', name: '张三丰', relationships: {} }) },
    )

    const npc = store.worldState.npcs['npc-1']
    const wrapper = mount(NPCProfile, { props: { npc } })

    expect(wrapper.find('.rel-line').exists()).toBe(false)
    expect(wrapper.find('.relationship-graph__empty').exists()).toBe(true)
  })

  // ── 11.3: NPC profile shows basic info ────────────────────────────────────

  it('shows NPC name, faction, martial level, and status', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      { 'faction-1': makeFaction({ id: 'faction-1', name: '武当派' }) },
      {
        'npc-1': makeNPC({
          id: 'npc-1',
          name: '张三丰',
          factionId: 'faction-1',
          martialLevel: 10,
          status: 'alive',
        }),
      },
    )

    const npc = store.worldState.npcs['npc-1']
    const wrapper = mount(NPCProfile, { props: { npc } })

    const text = wrapper.text()
    expect(text).toContain('张三丰')
    expect(text).toContain('武当派')
    expect(text).toContain('第 10 层')
    expect(text).toContain('在世')
  })

  it('shows personality traits', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      {
        'npc-1': makeNPC({
          id: 'npc-1',
          name: '张三丰',
          traits: ['沉稳', '仁慈', '睿智'],
        }),
      },
    )

    const npc = store.worldState.npcs['npc-1']
    const wrapper = mount(NPCProfile, { props: { npc } })

    const text = wrapper.text()
    expect(text).toContain('沉稳')
    expect(text).toContain('仁慈')
    expect(text).toContain('睿智')
  })

  it('shows inner state goal and emotion', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      {
        'npc-1': makeNPC({
          id: 'npc-1',
          name: '张三丰',
          innerState: { goal: '传道授业', emotion: '平静', attitudes: {} },
        }),
      },
    )

    const npc = store.worldState.npcs['npc-1']
    const wrapper = mount(NPCProfile, { props: { npc } })

    const text = wrapper.text()
    expect(text).toContain('传道授业')
    expect(text).toContain('平静')
  })

  // ── 11.6: Quick intervention button ───────────────────────────────────────

  it('emits open-intervention event with NPC id when button is clicked', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      { 'npc-1': makeNPC({ id: 'npc-1', name: '张三丰', status: 'alive' }) },
    )

    const npc = store.worldState.npcs['npc-1']
    const wrapper = mount(NPCProfile, { props: { npc } })

    await wrapper.find('.btn-intervention').trigger('click')

    expect(wrapper.emitted('open-intervention')).toBeTruthy()
    expect(wrapper.emitted('open-intervention')![0]).toEqual(['npc-1'])
  })

  it('disables intervention button for deceased NPCs', () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      { 'npc-1': makeNPC({ id: 'npc-1', name: '令狐冲', status: 'deceased' }) },
    )

    const npc = store.worldState.npcs['npc-1']
    const wrapper = mount(NPCProfile, { props: { npc } })

    const btn = wrapper.find('.btn-intervention')
    expect(btn.attributes('disabled')).toBeDefined()
  })

  it('does not render when npc prop is null', () => {
    const wrapper = mount(NPCProfile, { props: { npc: null } })

    expect(wrapper.find('.npc-profile-overlay').exists()).toBe(false)
  })

  // ── 11.6: NPCPanel passes open-intervention event up ──────────────────────

  it('NPCPanel emits open-intervention when profile button is clicked', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      { 'npc-1': makeNPC({ id: 'npc-1', name: '张三丰', status: 'alive' }) },
    )

    const wrapper = mount(NPCPanel)

    // Open profile
    await wrapper.find('.npc-list__item').trigger('click')
    expect(wrapper.find('.npc-profile-overlay').exists()).toBe(true)

    // Click intervention button
    await wrapper.find('.btn-intervention').trigger('click')

    // Profile should close and event should be emitted
    expect(wrapper.find('.npc-profile-overlay').exists()).toBe(false)
    expect(wrapper.emitted('open-intervention')).toBeTruthy()
    expect(wrapper.emitted('open-intervention')![0]).toEqual(['npc-1'])
  })
})
