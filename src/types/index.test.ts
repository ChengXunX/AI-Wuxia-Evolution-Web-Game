/**
 * Smoke tests for project setup and TypeScript types
 * Verifies that the project infrastructure is correctly configured
 */
import { describe, it, expect } from 'vitest'
import type {
  AIConfig,
  Faction,
  NPC,
  NPCInnerState,
  GameEvent,
  PlayerIntervention,
  WorldState,
  GameSave,
  InitialWorldData,
  WorldContext,
  TestResult,
} from './index'

describe('Project Setup Smoke Tests', () => {
  it('should be able to import vitest', () => {
    expect(true).toBe(true)
  })

  it('should create a valid AIConfig object', () => {
    const config: AIConfig = {
      apiUrl: 'https://api.openai.com/v1',
      apiKey: 'sk-test-key',
      modelName: 'gpt-4o',
    }
    expect(config.apiUrl).toBe('https://api.openai.com/v1')
    expect(config.modelName).toBe('gpt-4o')
  })

  it('should create a valid Faction object', () => {
    const faction: Faction = {
      id: 'faction-1',
      name: '武当派',
      philosophy: '以柔克刚，道法自然',
      region: '湖北武当山',
      prestige: 80,
      status: 'thriving',
      memberIds: ['npc-1', 'npc-2'],
      leaderNpcId: 'npc-1',
      foundedMonth: 1,
      dissolvedMonth: null,
    }
    expect(faction.name).toBe('武当派')
    expect(faction.prestige).toBe(80)
    expect(faction.status).toBe('thriving')
    expect(faction.dissolvedMonth).toBeNull()
  })

  it('should create a valid NPC object', () => {
    const innerState: NPCInnerState = {
      goal: '成为天下第一',
      emotion: '雄心勃勃',
      attitudes: { 'npc-2': '视为劲敌' },
    }

    const npc: NPC = {
      id: 'npc-1',
      name: '张三丰',
      factionId: 'faction-1',
      martialLevel: 10,
      traits: ['沉稳', '睿智', '仁慈'],
      innerState,
      relationships: { 'npc-2': 50 },
      status: 'alive',
      diedMonth: null,
      eventHistory: [],
    }
    expect(npc.name).toBe('张三丰')
    expect(npc.martialLevel).toBe(10)
    expect(npc.traits).toHaveLength(3)
    expect(npc.status).toBe('alive')
  })

  it('should create a valid GameEvent object', () => {
    const event: GameEvent = {
      id: 'event-1',
      month: 3,
      title: '武当少林大比武',
      description: '武当派与少林寺举行了一场盛大的武林大会...',
      type: 'martial_tournament',
      involvedNpcIds: ['npc-1', 'npc-2'],
      involvedFactionIds: ['faction-1', 'faction-2'],
      prestigeChanges: { 'faction-1': 10, 'faction-2': -5 },
      isPlayerIntervention: false,
    }
    expect(event.type).toBe('martial_tournament')
    expect(event.isPlayerIntervention).toBe(false)
    expect(event.prestigeChanges['faction-1']).toBe(10)
  })

  it('should create a valid PlayerIntervention object', () => {
    const intervention: PlayerIntervention = {
      id: 'intervention-1',
      month: 5,
      type: 'npc_command',
      targetNpcId: 'npc-1',
      content: '秘密联络少林寺，共同对抗魔教',
      appliedMonth: 5,
    }
    expect(intervention.type).toBe('npc_command')
    expect(intervention.targetNpcId).toBe('npc-1')
  })

  it('should create a valid WorldState object', () => {
    const worldState: WorldState = {
      currentMonth: 1,
      factions: {},
      npcs: {},
      interventionsThisMonth: 0,
      speed: 'medium',
      isPaused: false,
      version: '1.0.0',
    }
    expect(worldState.currentMonth).toBe(1)
    expect(worldState.speed).toBe('medium')
    expect(worldState.isPaused).toBe(false)
  })

  it('should create a valid GameSave object', () => {
    const worldState: WorldState = {
      currentMonth: 12,
      factions: {},
      npcs: {},
      interventionsThisMonth: 0,
      speed: 'slow',
      isPaused: true,
      version: '1.0.0',
    }

    const save: GameSave = {
      worldState,
      events: [],
      interventions: [],
      exportedAt: new Date().toISOString(),
      version: '1.0.0',
    }
    expect(save.version).toBe('1.0.0')
    expect(save.events).toHaveLength(0)
    expect(save.worldState.currentMonth).toBe(12)
  })

  it('should create valid InitialWorldData and WorldContext types', () => {
    const initialData: InitialWorldData = {
      factions: [],
      npcs: [],
    }
    expect(initialData.factions).toHaveLength(0)

    const context: WorldContext = {
      currentMonth: 6,
      factions: [],
      npcs: [],
      recentEvents: [],
    }
    expect(context.currentMonth).toBe(6)
    expect(context.pendingIntervention).toBeUndefined()
  })

  it('should create valid TestResult type', () => {
    const success: TestResult = { success: true }
    const failure: TestResult = { success: false, error: 'Connection refused' }

    expect(success.success).toBe(true)
    expect(failure.error).toBe('Connection refused')
  })
})
