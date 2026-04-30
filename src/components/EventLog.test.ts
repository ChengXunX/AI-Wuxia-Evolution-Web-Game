/**
 * EventLog.vue + ChronicleView.vue component tests
 * Tests:
 *   - 12.2: Event type filtering
 *   - 12.3: Keyword search by NPC/faction name
 *   - 12.5: Chronicle view groups events by year correctly
 *   - 12.6: Player intervention badge display
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import EventLog from './EventLog.vue'
import ChronicleView from './ChronicleView.vue'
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
    currentMonth: 24,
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
    month: 24,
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

// ─── EventLog Tests ───────────────────────────────────────────────────────────

describe('EventLog', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('shows total event count in header', () => {
    const store = useGameStore()
    store.worldState = makeWorldState()
    store.events = [
      makeEvent({ id: 'e1', month: 24 }),
      makeEvent({ id: 'e2', month: 24 }),
      makeEvent({ id: 'e3', month: 24 }),
    ]

    const wrapper = mount(EventLog)
    expect(wrapper.text()).toContain('共 3 件')
  })

  it('shows events sorted by month descending (newest first)', () => {
    const store = useGameStore()
    store.worldState = makeWorldState()
    store.events = [
      makeEvent({ id: 'e1', month: 24, title: '早期事件' }),
      makeEvent({ id: 'e2', month: 24, title: '最新事件' }),
      makeEvent({ id: 'e3', month: 24, title: '中期事件' }),
    ]

    const wrapper = mount(EventLog)
    const items = wrapper.findAll('.event-item')
    expect(items).toHaveLength(3)
    expect(items[0].text()).toContain('早期事件')
    expect(items[1].text()).toContain('最新事件')
    expect(items[2].text()).toContain('中期事件')
  })

  it('shows empty message when no events exist', () => {
    const store = useGameStore()
    store.worldState = makeWorldState()
    store.events = []

    const wrapper = mount(EventLog)
    expect(wrapper.text()).toContain('江湖尚且风平浪静')
  })

  // ── 12.2: Event type filtering ─────────────────────────────────────────────

  it('filters events by type: faction_conflict', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState()
    store.events = [
      makeEvent({ id: 'e1', type: 'faction_conflict', title: '门派冲突事件' }),
      makeEvent({ id: 'e2', type: 'hero_rise', title: '英雄崛起事件' }),
      makeEvent({ id: 'e3', type: 'faction_conflict', title: '另一个冲突' }),
    ]

    const wrapper = mount(EventLog)

    // Click the "门派冲突" filter button
    const filterBtns = wrapper.findAll('.filter-btn')
    const conflictBtn = filterBtns.find((btn) => btn.text() === '门派冲突')
    expect(conflictBtn).toBeDefined()
    await conflictBtn!.trigger('click')

    const items = wrapper.findAll('.event-item')
    expect(items).toHaveLength(2)
    expect(wrapper.text()).toContain('门派冲突事件')
    expect(wrapper.text()).toContain('另一个冲突')
    expect(wrapper.text()).not.toContain('英雄崛起事件')
  })

  it('shows all events when "全部" filter is selected', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState()
    store.events = [
      makeEvent({ id: 'e1', type: 'faction_conflict', title: '冲突' }),
      makeEvent({ id: 'e2', type: 'hero_rise', title: '崛起' }),
    ]

    const wrapper = mount(EventLog)

    // First filter to a specific type
    const filterBtns = wrapper.findAll('.filter-btn')
    const heroBtn = filterBtns.find((btn) => btn.text() === '英雄崛起')
    await heroBtn!.trigger('click')
    expect(wrapper.findAll('.event-item')).toHaveLength(1)

    // Then click "全部" to reset
    const allBtn = filterBtns.find((btn) => btn.text() === '全部')
    await allBtn!.trigger('click')
    expect(wrapper.findAll('.event-item')).toHaveLength(2)
  })

  it('filters events by type: natural_disaster', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState()
    store.events = [
      makeEvent({ id: 'e1', type: 'natural_disaster', title: '洪水' }),
      makeEvent({ id: 'e2', type: 'other', title: '其他事件' }),
    ]

    const wrapper = mount(EventLog)

    const filterBtns = wrapper.findAll('.filter-btn')
    const disasterBtn = filterBtns.find((btn) => btn.text() === '自然灾害')
    await disasterBtn!.trigger('click')

    const items = wrapper.findAll('.event-item')
    expect(items).toHaveLength(1)
    expect(wrapper.text()).toContain('洪水')
    expect(wrapper.text()).not.toContain('其他事件')
  })

  // ── 12.3: Keyword search ───────────────────────────────────────────────────

  it('filters events by NPC name keyword', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      {
        'npc-1': makeNPC({ id: 'npc-1', name: '张三丰' }),
        'npc-2': makeNPC({ id: 'npc-2', name: '令狐冲' }),
      },
    )
    store.events = [
      makeEvent({ id: 'e1', title: '事件A', involvedNpcIds: ['npc-1'], involvedFactionIds: [] }),
      makeEvent({ id: 'e2', title: '事件B', involvedNpcIds: ['npc-2'], involvedFactionIds: [] }),
    ]

    const wrapper = mount(EventLog)

    const searchInput = wrapper.find('.event-log__search-input')
    await searchInput.setValue('张三丰')

    const items = wrapper.findAll('.event-item')
    expect(items).toHaveLength(1)
    expect(wrapper.text()).toContain('事件A')
    expect(wrapper.text()).not.toContain('事件B')
  })

  it('filters events by faction name keyword', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {
        'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派' }),
        'faction-2': makeFaction({ id: 'faction-2', name: '武当派' }),
      },
      {},
    )
    store.events = [
      makeEvent({ id: 'e1', title: '事件A', involvedNpcIds: [], involvedFactionIds: ['faction-1'] }),
      makeEvent({ id: 'e2', title: '事件B', involvedNpcIds: [], involvedFactionIds: ['faction-2'] }),
    ]

    const wrapper = mount(EventLog)

    const searchInput = wrapper.find('.event-log__search-input')
    await searchInput.setValue('武当')

    const items = wrapper.findAll('.event-item')
    expect(items).toHaveLength(1)
    expect(wrapper.text()).toContain('事件B')
    expect(wrapper.text()).not.toContain('事件A')
  })

  it('shows empty message when search matches nothing', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      { 'faction-1': makeFaction({ id: 'faction-1', name: '峨眉派' }) },
      { 'npc-1': makeNPC({ id: 'npc-1', name: '张三丰' }) },
    )
    store.events = [
      makeEvent({ id: 'e1', involvedNpcIds: ['npc-1'], involvedFactionIds: ['faction-1'] }),
    ]

    const wrapper = mount(EventLog)

    await wrapper.find('.event-log__search-input').setValue('不存在的名字')

    expect(wrapper.text()).toContain('江湖尚且风平浪静')
  })

  it('shows all events when search is cleared', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState(
      {},
      { 'npc-1': makeNPC({ id: 'npc-1', name: '张三丰' }) },
    )
    store.events = [
      makeEvent({ id: 'e1', title: '事件A', involvedNpcIds: ['npc-1'], involvedFactionIds: [] }),
      makeEvent({ id: 'e2', title: '事件B', involvedNpcIds: [], involvedFactionIds: [] }),
    ]

    const wrapper = mount(EventLog)

    const searchInput = wrapper.find('.event-log__search-input')
    await searchInput.setValue('张三丰')
    expect(wrapper.findAll('.event-item')).toHaveLength(1)

    await searchInput.setValue('')
    expect(wrapper.findAll('.event-item')).toHaveLength(2)
  })

  // ── 12.4: Event detail expansion ──────────────────────────────────────────

  it('expands event description when clicked', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState()
    store.events = [
      makeEvent({ id: 'e1', title: '测试事件', description: '这是完整的事件描述文本。' }),
    ]

    const wrapper = mount(EventLog)

    // Description should not be visible initially
    expect(wrapper.find('.event-item__description').exists()).toBe(false)

    // Click to expand
    await wrapper.find('.event-item').trigger('click')

    expect(wrapper.find('.event-item__description').exists()).toBe(true)
    expect(wrapper.text()).toContain('这是完整的事件描述文本。')
  })

  it('collapses event description when clicked again', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState()
    store.events = [makeEvent({ id: 'e1' })]

    const wrapper = mount(EventLog)

    await wrapper.find('.event-item').trigger('click')
    expect(wrapper.find('.event-item__description').exists()).toBe(true)

    await wrapper.find('.event-item').trigger('click')
    expect(wrapper.find('.event-item__description').exists()).toBe(false)
  })

  // ── 12.6: Player intervention badge ───────────────────────────────────────

  it('shows intervention badge for player-triggered events', () => {
    const store = useGameStore()
    store.worldState = makeWorldState()
    store.events = [
      makeEvent({ id: 'e1', title: '干预事件', isPlayerIntervention: true }),
      makeEvent({ id: 'e2', title: '普通事件', isPlayerIntervention: false }),
    ]

    const wrapper = mount(EventLog)

    const badges = wrapper.findAll('.event-item__badge')
    expect(badges).toHaveLength(1)
    expect(badges[0].text()).toBe('幕后操控')
  })

  it('applies intervention styling to player-triggered events', () => {
    const store = useGameStore()
    store.worldState = makeWorldState()
    store.events = [
      makeEvent({ id: 'e1', isPlayerIntervention: true }),
    ]

    const wrapper = mount(EventLog)

    const item = wrapper.find('.event-item')
    expect(item.classes()).toContain('event-item--intervention')
  })

  // ── Tab switching ──────────────────────────────────────────────────────────

  it('switches to chronicle view when tab is clicked', async () => {
    const store = useGameStore()
    store.worldState = makeWorldState()
    store.events = [makeEvent({ id: 'e1', month: 24 })]

    const wrapper = mount(EventLog)

    // Initially in stream view
    expect(wrapper.find('.event-log__list-wrapper').exists()).toBe(true)
    expect(wrapper.find('.event-log__chronicle-wrapper').exists()).toBe(false)

    // Click chronicle tab
    const tabs = wrapper.findAll('.event-log__tab')
    const chronicleTab = tabs.find((t) => t.text() === '江湖年鉴')
    await chronicleTab!.trigger('click')

    expect(wrapper.find('.event-log__list-wrapper').exists()).toBe(false)
    expect(wrapper.find('.event-log__chronicle-wrapper').exists()).toBe(true)
  })
})

// ─── ChronicleView Tests ──────────────────────────────────────────────────────

describe('ChronicleView', () => {
  // ── 12.5: Year grouping ────────────────────────────────────────────────────

  it('groups events by game year (12 months per year)', () => {
    const events: GameEvent[] = [
      makeEvent({ id: 'e1', month: 1, title: '第一年事件' }),
      makeEvent({ id: 'e2', month: 6, title: '第一年中期' }),
      makeEvent({ id: 'e3', month: 13, title: '第二年事件' }),
      makeEvent({ id: 'e4', month: 25, title: '第三年事件' }),
    ]

    const wrapper = mount(ChronicleView, { props: { events } })

    const yearHeaders = wrapper.findAll('.chronicle-year__header')
    expect(yearHeaders).toHaveLength(3)

    // Years should be sorted descending (newest first)
    expect(yearHeaders[0].text()).toContain('第 3 年')
    expect(yearHeaders[1].text()).toContain('第 2 年')
    expect(yearHeaders[2].text()).toContain('第 1 年')
  })

  it('shows correct event count per year', () => {
    const events: GameEvent[] = [
      makeEvent({ id: 'e1', month: 1 }),
      makeEvent({ id: 'e2', month: 6 }),
      makeEvent({ id: 'e3', month: 11 }),
      makeEvent({ id: 'e4', month: 13 }),
    ]

    const wrapper = mount(ChronicleView, { props: { events } })

    const yearHeaders = wrapper.findAll('.chronicle-year__header')
    // Year 2 (month 13) has 1 event
    expect(yearHeaders[0].text()).toContain('1 件大事')
    // Year 1 (months 1, 6, 11) has 3 events
    expect(yearHeaders[1].text()).toContain('3 件大事')
  })

  it('sorts events within a year by month descending', () => {
    const events: GameEvent[] = [
      makeEvent({ id: 'e1', month: 2, title: '二月事件' }),
      makeEvent({ id: 'e2', month: 11, title: '十一月事件' }),
      makeEvent({ id: 'e3', month: 7, title: '七月事件' }),
    ]

    const wrapper = mount(ChronicleView, { props: { events } })

    const eventItems = wrapper.findAll('.chronicle-event')
    expect(eventItems[0].text()).toContain('十一月事件')
    expect(eventItems[1].text()).toContain('七月事件')
    expect(eventItems[2].text()).toContain('二月事件')
  })

  it('shows month within year correctly (month 12 = 第 12 月)', () => {
    const events: GameEvent[] = [
      makeEvent({ id: 'e1', month: 12 }),
    ]

    const wrapper = mount(ChronicleView, { props: { events } })

    expect(wrapper.text()).toContain('第 12 月')
  })

  it('shows month within year correctly (month 13 = 第 1 月 of year 2)', () => {
    const events: GameEvent[] = [
      makeEvent({ id: 'e1', month: 13 }),
    ]

    const wrapper = mount(ChronicleView, { props: { events } })

    expect(wrapper.text()).toContain('第 1 月')
    expect(wrapper.text()).toContain('第 2 年')
  })

  it('shows empty message when no events exist', () => {
    const wrapper = mount(ChronicleView, { props: { events: [] } })

    expect(wrapper.text()).toContain('江湖尚无风云录')
  })

  it('shows intervention badge for player-triggered events', () => {
    const events: GameEvent[] = [
      makeEvent({ id: 'e1', isPlayerIntervention: true }),
      makeEvent({ id: 'e2', isPlayerIntervention: false }),
    ]

    const wrapper = mount(ChronicleView, { props: { events } })

    const badges = wrapper.findAll('.chronicle-event__badge')
    expect(badges).toHaveLength(1)
    expect(badges[0].text()).toBe('幕后操控')
  })

  it('truncates long descriptions in chronicle view', () => {
    // The truncate function cuts at 80 characters, so we need a string longer than 80 chars
    const longDesc = '这是一段非常长的描述文本超过了八十个字符的限制应该被截断并显示省略号这是一段非常长的描述文本超过了八十个字符的限制需要更多文字来确保超过限制还需要继续添加更多的文字才能超过八十个字符'
    expect(longDesc.length).toBeGreaterThan(80) // sanity check

    const events: GameEvent[] = [
      makeEvent({ id: 'e1', description: longDesc }),
    ]

    const wrapper = mount(ChronicleView, { props: { events } })

    const summary = wrapper.find('.chronicle-event__summary')
    expect(summary.text().length).toBeLessThan(longDesc.length)
    expect(summary.text()).toContain('…')
  })
})
