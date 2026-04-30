/**
 * WorldInitializer.vue integration tests (Mock AI)
 * Tests:
 *   - 14.1: Shows "new game" button when no save exists
 *   - 14.2: Shows loading state during initialization
 *   - 14.3: Retries up to 3 times on failure
 *   - 14.4: Writes data to GameStore on success
 *   - 14.5: Shows world overview after initialization
 *   - 14.6: Error handling and retry flow
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import WorldInitializer from './WorldInitializer.vue'
import { useGameStore } from '../store/gameStore'
import type { Faction, NPC } from '../types'

// ─── Mock AIEngine ───────────────────────────────────────────────────────────

const mockGenerateInitialWorld = vi.fn()

vi.mock('../engine/AIEngine', () => ({
  AIEngine: vi.fn().mockImplementation(() => ({
    generateInitialWorld: mockGenerateInitialWorld,
  })),
}))

// ─── Mock ConfigManager ──────────────────────────────────────────────────────

const mockLoadConfig = vi.fn()

vi.mock('../engine/ConfigManager', () => ({
  ConfigManager: vi.fn().mockImplementation(() => ({
    loadConfig: mockLoadConfig,
  })),
}))

// ─── Mock StorageLayer ───────────────────────────────────────────────────────

vi.mock('../storage/StorageLayer', () => ({
  StorageLayer: vi.fn().mockImplementation(() => ({
    saveGameState: vi.fn().mockResolvedValue(undefined),
  })),
}))

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeFaction(overrides: Partial<Faction> = {}): Faction {
  return {
    id: 'faction-1',
    name: '峨眉派',
    philosophy: '慈悲为怀',
    region: '四川',
    prestige: 60,
    status: 'normal',
    memberIds: ['npc-1'],
    leaderNpcId: 'npc-1',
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

function makeInitialWorldData() {
  return {
    factions: [
      makeFaction({ id: 'f1', name: '峨眉派', memberIds: ['n1'] }),
      makeFaction({ id: 'f2', name: '武当派', memberIds: ['n2'] }),
    ],
    npcs: [
      makeNPC({ id: 'n1', name: '张三丰', factionId: 'f1' }),
      makeNPC({ id: 'n2', name: '令狐冲', factionId: 'f2' }),
    ],
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('WorldInitializer', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    mockLoadConfig.mockReturnValue({
      apiUrl: 'https://api.example.com/v1',
      apiKey: 'test-key',
      modelName: 'gpt-4o',
    })
  })

  // ── 14.1: New game entry ───────────────────────────────────────────────────

  it('shows "开始新游戏" button initially', () => {
    const wrapper = mount(WorldInitializer)

    expect(wrapper.find('.btn-new-game').exists()).toBe(true)
    expect(wrapper.text()).toContain('开始新游戏')
    expect(wrapper.text()).toContain('AI 武侠江湖')
  })

  // ── 14.2: Loading state ────────────────────────────────────────────────────

  it('shows loading state when new game is started', async () => {
    mockGenerateInitialWorld.mockReturnValue(new Promise(() => {})) // never resolves

    const wrapper = mount(WorldInitializer)

    await wrapper.find('.btn-new-game').trigger('click')

    expect(wrapper.find('.world-initializer__loading').exists()).toBe(true)
    expect(wrapper.text()).toContain('AI 正在创造武侠世界')
  })

  // ── 14.3: Retry logic ──────────────────────────────────────────────────────

  it('retries up to 3 times on failure then shows error', async () => {
    mockGenerateInitialWorld.mockRejectedValue(new Error('API 连接失败'))

    const wrapper = mount(WorldInitializer)

    await wrapper.find('.btn-new-game').trigger('click')
    await flushPromises()

    // After 3 failed attempts, should show error
    expect(wrapper.find('.world-initializer__error').exists()).toBe(true)
    expect(wrapper.text()).toContain('世界创建失败')
    expect(wrapper.text()).toContain('API 连接失败')
    expect(mockGenerateInitialWorld).toHaveBeenCalledTimes(3)
  })

  it('shows retry button after failure', async () => {
    mockGenerateInitialWorld.mockRejectedValue(new Error('网络错误'))

    const wrapper = mount(WorldInitializer)

    await wrapper.find('.btn-new-game').trigger('click')
    await flushPromises()

    expect(wrapper.find('.btn-retry').exists()).toBe(true)
  })

  it('allows retrying after failure', async () => {
    mockGenerateInitialWorld
      .mockRejectedValueOnce(new Error('失败1'))
      .mockRejectedValueOnce(new Error('失败2'))
      .mockRejectedValueOnce(new Error('失败3'))
      .mockResolvedValueOnce(makeInitialWorldData())

    const wrapper = mount(WorldInitializer)

    // First attempt fails
    await wrapper.find('.btn-new-game').trigger('click')
    await flushPromises()
    expect(wrapper.find('.world-initializer__error').exists()).toBe(true)

    // Retry succeeds
    await wrapper.find('.btn-retry').trigger('click')
    await flushPromises()
    expect(wrapper.find('.world-initializer__overview').exists()).toBe(true)
  })

  // ── 14.4: Data written to GameStore ────────────────────────────────────────

  it('writes world data to GameStore on success', async () => {
    mockGenerateInitialWorld.mockResolvedValue(makeInitialWorldData())

    const store = useGameStore()
    const wrapper = mount(WorldInitializer)

    await wrapper.find('.btn-new-game').trigger('click')
    await flushPromises()

    expect(store.worldState).not.toBeNull()
    expect(store.worldState!.currentMonth).toBe(1)
    expect(Object.keys(store.worldState!.factions)).toHaveLength(2)
    expect(Object.keys(store.worldState!.npcs)).toHaveLength(2)
    expect(store.events).toHaveLength(0)
  })

  // ── 14.5: World overview ───────────────────────────────────────────────────

  it('shows world overview with faction list after initialization', async () => {
    mockGenerateInitialWorld.mockResolvedValue(makeInitialWorldData())

    const wrapper = mount(WorldInitializer)

    await wrapper.find('.btn-new-game').trigger('click')
    await flushPromises()

    expect(wrapper.find('.world-initializer__overview').exists()).toBe(true)
    expect(wrapper.text()).toContain('江湖已成')
    expect(wrapper.text()).toContain('峨眉派')
    expect(wrapper.text()).toContain('武当派')
  })

  it('shows "进入江湖" button in overview', async () => {
    mockGenerateInitialWorld.mockResolvedValue(makeInitialWorldData())

    const wrapper = mount(WorldInitializer)

    await wrapper.find('.btn-new-game').trigger('click')
    await flushPromises()

    expect(wrapper.find('.btn-enter-game').exists()).toBe(true)
    expect(wrapper.text()).toContain('进入江湖')
  })

  it('emits initialization-complete when entering game', async () => {
    mockGenerateInitialWorld.mockResolvedValue(makeInitialWorldData())

    const wrapper = mount(WorldInitializer)

    await wrapper.find('.btn-new-game').trigger('click')
    await flushPromises()

    await wrapper.find('.btn-enter-game').trigger('click')

    expect(wrapper.emitted('initialization-complete')).toBeTruthy()
  })

  // ── Config missing ─────────────────────────────────────────────────────────

  it('shows error when config is not found', async () => {
    mockLoadConfig.mockReturnValue(null)

    const wrapper = mount(WorldInitializer)

    await wrapper.find('.btn-new-game').trigger('click')
    await flushPromises()

    expect(wrapper.find('.world-initializer__error').exists()).toBe(true)
    expect(wrapper.text()).toContain('未找到 AI 接口配置')
  })
})
