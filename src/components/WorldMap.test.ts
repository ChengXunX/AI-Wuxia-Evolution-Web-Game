/**
 * WorldMap.vue component tests
 * Tests: faction nodes rendering, dissolved faction styling,
 *        event markers (last 6 months only), faction detail panel
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import WorldMap from './WorldMap.vue'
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

function makeWorldState(factions: Record<string, Faction> = {}, npcs: Record<string, NPC> = {}): WorldState {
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
    involvedNpcIds: [],
    involvedFactionIds: ['faction-1'],
    prestigeChanges: {},
    isPlayerIntervention: false,
    ...overrides,
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('WorldMap', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  // ── 10.1 / 10.2: Faction nodes rendering ─────────────────────────────────

  it('renders a faction node for each faction in worldState', () => {
    const store = useGameStore()
    store.worldState = makeWorldState({
      'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派' }),
      'faction-2': makeFaction({ id: 'faction-2', name: '武当派' }),
      'faction-3': makeFaction({ id: 'faction-3', name: '少林寺' }),
    })

    const wrapper = mount(WorldMap)

    const nodes = wrapper.findAll('.faction-node')
    expect(nodes).toHaveLength(3)
  })

  it('renders faction name and prestige for each node', () => {
    const store = useGameStore()
    store.worldState = makeWorldState({
      'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派', prestige: 75 }),
    })

    const wrapper = mount(WorldMap)

    expect(wrapper.text()).toContain('峨眉派')
    expect(wrapper.text()).toContain('声望 75')
  })

  it('shows status labels for all status types', () => {
    const store = useGameStore()
    store.worldState = makeWorldState({
      'f1': makeFaction({ id: 'f1', name: '鼎盛派', status: 'thriving' }),
      'f2': makeFaction({ id: 'f2', name: '正常派', status: 'normal' }),
      'f3': makeFaction({ id: 'f3', name: '衰落派', status: 'declining' }),
      'f4': makeFaction({ id: 'f4', name: '解散派', status: 'dissolved' }),
    })

    const wrapper = mount(WorldMap)
    const text = wrapper.text()

    expect(text).toContain('鼎盛')
    expect(text).toContain('正常')
    expect(text).toContain('衰落')
    expect(text).toContain('解散')
  })

  it('renders no faction nodes when worldState is null', () => {
    const store = useGameStore()
    store.worldState = null

    const wrapper = mount(WorldMap)

    const nodes = wrapper.findAll('.faction-node')
    expect(nodes).toHaveLength(0)
  })

  // ── 10.2: Dissolved faction styling ──────────────────────────────────────

  it('applies dissolved class to dissolved factions', () => {
    const store = useGameStore()
    store.worldState = makeWorldState({
      'faction-1': makeFaction({ id: 'faction-1', name: '解散派', status: 'dissolved' }),
      'faction-2': makeFaction({ id: 'faction-2', name: '正常派', status: 'normal' }),
    })

    const wrapper = mount(WorldMap)

    const dissolvedNodes = wrapper.findAll('.faction-node--dissolved')
    expect(dissolvedNodes).toHaveLength(1)
  })

  it('does not apply dissolved class to non-dissolved factions', () => {
    const store = useGameStore()
    store.worldState = makeWorldState({
      'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派', status: 'normal' }),
      'faction-2': makeFaction({ id: 'faction-2', name: '武当派', status: 'thriving' }),
    })

    const wrapper = mount(WorldMap)

    const dissolvedNodes = wrapper.findAll('.faction-node--dissolved')
    expect(dissolvedNodes).toHaveLength(0)
  })

  // ── 10.4: Event markers — only last 6 months ─────────────────────────────

  it('shows event markers only for events within the last 6 months', () => {
    const store = useGameStore()
    store.worldState = makeWorldState({
      'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派' }),
    })
    // currentMonth = 12, so cutoff = 12 - 6 = 6; events with month > 6 are shown
    store.events = [
      makeEvent({ id: 'e1', month: 7, involvedFactionIds: ['faction-1'] }),  // within range
      makeEvent({ id: 'e2', month: 12, involvedFactionIds: ['faction-1'] }), // within range
      makeEvent({ id: 'e3', month: 6, involvedFactionIds: ['faction-1'] }),  // exactly at cutoff — excluded
      makeEvent({ id: 'e4', month: 1, involvedFactionIds: ['faction-1'] }),  // too old
    ]

    const wrapper = mount(WorldMap)

    const markers = wrapper.findAll('.event-marker')
    expect(markers).toHaveLength(2)
  })

  it('shows no event markers when there are no recent events', () => {
    const store = useGameStore()
    store.worldState = makeWorldState({
      'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派' }),
    })
    store.events = [
      makeEvent({ id: 'e1', month: 1, involvedFactionIds: ['faction-1'] }),
      makeEvent({ id: 'e2', month: 3, involvedFactionIds: ['faction-1'] }),
    ]

    const wrapper = mount(WorldMap)

    const markers = wrapper.findAll('.event-marker')
    expect(markers).toHaveLength(0)
  })

  it('shows all recent events when all are within last 6 months', () => {
    const store = useGameStore()
    store.worldState = makeWorldState({
      'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派' }),
    })
    store.events = [
      makeEvent({ id: 'e1', month: 8, involvedFactionIds: ['faction-1'] }),
      makeEvent({ id: 'e2', month: 9, involvedFactionIds: ['faction-1'] }),
      makeEvent({ id: 'e3', month: 11, involvedFactionIds: ['faction-1'] }),
    ]

    const wrapper = mount(WorldMap)

    const markers = wrapper.findAll('.event-marker')
    expect(markers).toHaveLength(3)
  })

  // ── 10.3: Faction detail panel ────────────────────────────────────────────

  it('does not show detail panel initially', () => {
    const store = useGameStore()
    store.worldState = makeWorldState({
      'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派' }),
    })

    const wrapper = mount(WorldMap)

    expect(wrapper.find('.detail-panel').exists()).toBe(false)
  })

  it('shows detail panel when a faction node is clicked', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState({
      'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派', prestige: 65 }),
    })

    const wrapper = mount(WorldMap)

    await wrapper.find('.faction-node').trigger('click')

    expect(wrapper.find('.detail-panel').exists()).toBe(true)
    expect(wrapper.find('.detail-panel').text()).toContain('峨眉派')
  })

  it('shows faction member count in detail panel', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState({
      'faction-1': makeFaction({
        id: 'faction-1',
        name: '峨眉派',
        memberIds: ['npc-1', 'npc-2', 'npc-3'],
      }),
    })

    const wrapper = mount(WorldMap)

    await wrapper.find('.faction-node').trigger('click')

    expect(wrapper.find('.detail-panel').text()).toContain('3 人')
  })

  it('shows leader NPC name in detail panel when leader exists', async () => {
    const store = useGameStore()
    const npc = makeNPC({ id: 'npc-leader', name: '张三丰', factionId: 'faction-1' })
    store.worldState = makeWorldState(
      {
        'faction-1': makeFaction({
          id: 'faction-1',
          name: '武当派',
          leaderNpcId: 'npc-leader',
        }),
      },
      { 'npc-leader': npc },
    )

    const wrapper = mount(WorldMap)

    await wrapper.find('.faction-node').trigger('click')

    expect(wrapper.find('.detail-panel').text()).toContain('张三丰')
  })

  it('shows fallback text when faction has no leader', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState({
      'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派', leaderNpcId: null }),
    })

    const wrapper = mount(WorldMap)

    await wrapper.find('.faction-node').trigger('click')

    expect(wrapper.find('.detail-panel').text()).toContain('无掌门')
  })

  it('closes detail panel when close button is clicked', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState({
      'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派' }),
    })

    const wrapper = mount(WorldMap)

    await wrapper.find('.faction-node').trigger('click')
    expect(wrapper.find('.detail-panel').exists()).toBe(true)

    await wrapper.find('.detail-panel__close').trigger('click')
    expect(wrapper.find('.detail-panel').exists()).toBe(false)
  })

  it('shows recent events in detail panel (up to 3)', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState({
      'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派' }),
    })
    store.events = [
      makeEvent({ id: 'e1', month: 10, title: '事件一', involvedFactionIds: ['faction-1'] }),
      makeEvent({ id: 'e2', month: 9, title: '事件二', involvedFactionIds: ['faction-1'] }),
      makeEvent({ id: 'e3', month: 8, title: '事件三', involvedFactionIds: ['faction-1'] }),
      makeEvent({ id: 'e4', month: 7, title: '事件四', involvedFactionIds: ['faction-1'] }),
    ]

    const wrapper = mount(WorldMap)

    await wrapper.find('.faction-node').trigger('click')

    const eventItems = wrapper.findAll('.detail-events__item')
    expect(eventItems).toHaveLength(3)
  })

  // ── 10.5: Timeline slider ─────────────────────────────────────────────────

  it('renders the timeline slider', () => {
    const store = useGameStore()
    store.worldState = makeWorldState()

    const wrapper = mount(WorldMap)

    expect(wrapper.find('.timeline-bar__slider').exists()).toBe(true)
    expect(wrapper.find('input[type="range"]').exists()).toBe(true)
  })

  it('timeline slider max equals currentMonth', () => {
    const store = useGameStore()
    store.worldState = makeWorldState()
    // currentMonth = 12 from makeWorldState

    const wrapper = mount(WorldMap)

    const slider = wrapper.find('input[type="range"]')
    expect(slider.attributes('max')).toBe('12')
  })

  it('does not show history mode badge when at current month', () => {
    const store = useGameStore()
    store.worldState = makeWorldState()

    const wrapper = mount(WorldMap)

    // Timeline initializes to currentMonth (12), so no history badge
    expect(wrapper.find('.history-badge').exists()).toBe(false)
  })

  // ── 10.4: Event marker click shows event details ──────────────────────────

  it('shows event popup when an event marker is clicked', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState({
      'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派' }),
    })
    store.events = [
      makeEvent({ id: 'e1', month: 10, title: '武林大会', description: '各派高手齐聚。', involvedFactionIds: ['faction-1'] }),
    ]

    const wrapper = mount(WorldMap)

    await wrapper.find('.event-marker').trigger('click')

    expect(wrapper.find('.event-popup').exists()).toBe(true)
    expect(wrapper.find('.event-popup').text()).toContain('武林大会')
    expect(wrapper.find('.event-popup').text()).toContain('各派高手齐聚。')
  })

  it('closes event popup when close button is clicked', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState({
      'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派' }),
    })
    store.events = [
      makeEvent({ id: 'e1', month: 10, title: '武林大会', involvedFactionIds: ['faction-1'] }),
    ]

    const wrapper = mount(WorldMap)

    await wrapper.find('.event-marker').trigger('click')
    expect(wrapper.find('.event-popup').exists()).toBe(true)

    await wrapper.find('.event-popup__close').trigger('click')
    expect(wrapper.find('.event-popup').exists()).toBe(false)
  })
})
