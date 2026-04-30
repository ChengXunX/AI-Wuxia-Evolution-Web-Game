// Unit tests for AIEngine (Task 5.9)
// Mock fetch using vi.stubGlobal

import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { AIEngine, fuzzyMatch, buildContextEvents, type AIError } from './AIEngine'
import type { AIConfig, Faction, GameEvent, NPC, WorldContext } from '../types'

// ─── Test helpers ─────────────────────────────────────────────────────────────

const testConfig: AIConfig = {
  apiUrl: 'https://api.example.com/v1',
  apiKey: 'test-key',
  modelName: 'gpt-4o',
}

function makeOkResponse(content: string): Response {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      choices: [{ message: { content } }],
    }),
  } as unknown as Response
}

function makeErrorResponse(status: number): Response {
  return {
    ok: false,
    status,
    json: async () => ({}),
  } as unknown as Response
}

function makeFaction(overrides: Partial<Faction> = {}): Faction {
  return {
    id: 'faction-1',
    name: '峨眉派',
    philosophy: '慈悲为怀',
    region: '四川',
    prestige: 70,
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
    name: '张无忌',
    factionId: 'faction-1',
    martialLevel: 8,
    traits: ['仁义', '勇敢', '善良'],
    innerState: { goal: '保护明教', emotion: '坚定', attitudes: {} },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
    ...overrides,
  }
}

function makeGameEvent(overrides: Partial<GameEvent> = {}): GameEvent {
  return {
    id: 'event-1',
    month: 5,
    title: '武林大会',
    description: '各派齐聚',
    type: 'martial_tournament',
    involvedNpcIds: ['npc-1'],
    involvedFactionIds: ['faction-1'],
    prestigeChanges: {},
    isPlayerIntervention: false,
    ...overrides,
  }
}

function makeWorldContext(overrides: Partial<WorldContext> = {}): WorldContext {
  return {
    currentMonth: 13,
    factions: [makeFaction()],
    npcs: [makeNPC()],
    recentEvents: [],
    ...overrides,
  }
}

// ─── fuzzyMatch tests ─────────────────────────────────────────────────────────

describe('fuzzyMatch', () => {
  it('returns exact match', () => {
    expect(fuzzyMatch('峨眉派', ['峨眉派', '武当派'])).toBe('峨眉派')
  })

  it('returns match when AI name is substring of known name', () => {
    expect(fuzzyMatch('峨眉', ['峨眉派', '武当派'])).toBe('峨眉派')
  })

  it('returns match when known name is substring of AI name', () => {
    expect(fuzzyMatch('峨眉派掌门', ['峨眉派', '武当派'])).toBe('峨眉派')
  })

  it('returns null when no match found', () => {
    expect(fuzzyMatch('少林寺', ['峨眉派', '武当派'])).toBeNull()
  })

  it('returns null for empty known names', () => {
    expect(fuzzyMatch('峨眉派', [])).toBeNull()
  })

  it('returns null for empty AI name', () => {
    expect(fuzzyMatch('', ['峨眉派'])).toBeNull()
  })
})

// ─── buildContextEvents tests ─────────────────────────────────────────────────

describe('buildContextEvents', () => {
  it('includes events within last 12 months and excludes older ones', () => {
    // currentMonth=13, window is month > 1 (i.e., months 2-13 are included)
    // month 1 is NOT included (1 > 13-12 = 1 is false)
    // month 2 IS included (2 > 1)
    const events = [
      makeGameEvent({ id: 'e1', month: 1 }), // excluded: 1 > 1 is false
      makeGameEvent({ id: 'e2', month: 5 }), // included
      makeGameEvent({ id: 'e3', month: 13 }), // included
    ]
    const result = buildContextEvents(events, 13)
    expect(result.map((e) => e.id)).toEqual(['e2', 'e3'])
  })

  it('excludes events exactly 12 months ago (boundary: month > currentMonth - 12)', () => {
    const events = [
      makeGameEvent({ id: 'e1', month: 1 }), // 13 - 12 = 1, NOT included (not strictly greater)
      makeGameEvent({ id: 'e2', month: 2 }), // included
    ]
    const result = buildContextEvents(events, 13)
    expect(result.map((e) => e.id)).toEqual(['e2'])
  })

  it('returns empty array when no events in window', () => {
    const events = [makeGameEvent({ id: 'e1', month: 1 })]
    const result = buildContextEvents(events, 13)
    expect(result).toHaveLength(0)
  })

  it('returns all events when all are within window', () => {
    const events = [
      makeGameEvent({ id: 'e1', month: 10 }),
      makeGameEvent({ id: 'e2', month: 11 }),
      makeGameEvent({ id: 'e3', month: 12 }),
    ]
    const result = buildContextEvents(events, 13)
    expect(result).toHaveLength(3)
  })
})

// ─── AIEngine unit tests ──────────────────────────────────────────────────────

describe('AIEngine', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  // ── Prompt construction ──────────────────────────────────────────────────

  describe('generateMonthlyEvents - prompt construction', () => {
    it('includes faction data in the prompt', async () => {
      const faction = makeFaction({ name: '峨眉派', prestige: 75 })
      const context = makeWorldContext({ factions: [faction], npcs: [] })

      let capturedBody: string | null = null
      vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
        capturedBody = init.body as string
        return makeOkResponse(JSON.stringify({ events: [] }))
      }))

      const engine = new AIEngine(testConfig)
      await engine.generateMonthlyEvents(context)

      expect(capturedBody).toContain('峨眉派')
      expect(capturedBody).toContain('75')
    })

    it('includes NPC data in the prompt', async () => {
      const npc = makeNPC({ name: '张无忌', martialLevel: 9 })
      const context = makeWorldContext({ npcs: [npc] })

      let capturedBody: string | null = null
      vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
        capturedBody = init.body as string
        return makeOkResponse(JSON.stringify({ events: [] }))
      }))

      const engine = new AIEngine(testConfig)
      await engine.generateMonthlyEvents(context)

      expect(capturedBody).toContain('张无忌')
      expect(capturedBody).toContain('9')
    })

    it('includes only last 12 months of events in prompt', async () => {
      const oldEvent = makeGameEvent({ id: 'old', month: 1, title: '古老事件' })
      const recentEvent = makeGameEvent({ id: 'recent', month: 10, title: '近期事件' })
      const context = makeWorldContext({
        currentMonth: 13,
        recentEvents: [oldEvent, recentEvent],
      })

      let capturedBody: string | null = null
      vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
        capturedBody = init.body as string
        return makeOkResponse(JSON.stringify({ events: [] }))
      }))

      const engine = new AIEngine(testConfig)
      await engine.generateMonthlyEvents(context)

      expect(capturedBody).toContain('近期已发生事件')
      expect(capturedBody).not.toContain('古老事件')
    })

    it('includes intervention content when provided', async () => {
      const context = makeWorldContext()
      const intervention = {
        id: 'int-1',
        month: 13,
        type: 'event_intervention' as const,
        targetNpcId: null,
        content: '让峨眉派获得胜利',
        appliedMonth: 13,
      }

      let capturedBody: string | null = null
      vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
        capturedBody = init.body as string
        return makeOkResponse(JSON.stringify({ events: [] }))
      }))

      const engine = new AIEngine(testConfig)
      await engine.generateMonthlyEventsWithIntervention(context, intervention)

      expect(capturedBody).toContain('让峨眉派获得胜利')
    })
  })

  // ── JSON parsing ─────────────────────────────────────────────────────────

  describe('JSON parsing', () => {
    it('correctly parses valid event JSON', async () => {
      const faction = makeFaction({ id: 'f1', name: '峨眉派' })
      const npc = makeNPC({ id: 'n1', name: '张无忌', factionId: 'f1' })
      const context = makeWorldContext({ factions: [faction], npcs: [npc] })

      const responseJSON = JSON.stringify({
        events: [
          {
            title: '武林大会',
            description: '各派齐聚华山',
            type: 'martial_tournament',
            involvedNpcs: ['张无忌'],
            involvedFactions: ['峨眉派'],
            prestigeChanges: { '峨眉派': 10 },
            npcStateChanges: [],
          },
        ],
      })

      vi.stubGlobal('fetch', vi.fn(async () => makeOkResponse(responseJSON)))

      const engine = new AIEngine(testConfig)
      const events = await engine.generateMonthlyEvents(context)

      expect(events).toHaveLength(1)
      expect(events[0].title).toBe('武林大会')
      expect(events[0].type).toBe('martial_tournament')
      expect(events[0].involvedNpcIds).toContain('n1')
      expect(events[0].involvedFactionIds).toContain('f1')
      expect(events[0].prestigeChanges['f1']).toBe(10)
    })

    it('returns empty array when AI returns no events', async () => {
      const context = makeWorldContext()
      vi.stubGlobal('fetch', vi.fn(async () => makeOkResponse(JSON.stringify({ events: [] }))))

      const engine = new AIEngine(testConfig)
      const events = await engine.generateMonthlyEvents(context)
      expect(events).toHaveLength(0)
    })

    it('limits events to 3 even if AI returns more', async () => {
      const context = makeWorldContext()
      const responseJSON = JSON.stringify({
        events: [
          { title: 'E1', description: '', type: 'other', involvedNpcs: [], involvedFactions: [], prestigeChanges: {} },
          { title: 'E2', description: '', type: 'other', involvedNpcs: [], involvedFactions: [], prestigeChanges: {} },
          { title: 'E3', description: '', type: 'other', involvedNpcs: [], involvedFactions: [], prestigeChanges: {} },
          { title: 'E4', description: '', type: 'other', involvedNpcs: [], involvedFactions: [], prestigeChanges: {} },
        ],
      })
      vi.stubGlobal('fetch', vi.fn(async () => makeOkResponse(responseJSON)))

      const engine = new AIEngine(testConfig)
      const events = await engine.generateMonthlyEvents(context)
      expect(events).toHaveLength(3)
    })

    it('handles JSON wrapped in markdown code fences', async () => {
      const context = makeWorldContext()
      const responseWithFences = '```json\n' + JSON.stringify({ events: [] }) + '\n```'
      vi.stubGlobal('fetch', vi.fn(async () => makeOkResponse(responseWithFences)))

      const engine = new AIEngine(testConfig)
      const events = await engine.generateMonthlyEvents(context)
      expect(events).toHaveLength(0)
    })
  })

  // ── Retry logic ───────────────────────────────────────────────────────────

  describe('retry logic', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('retries on 5xx errors and eventually succeeds', async () => {
      const context = makeWorldContext()
      let callCount = 0

      vi.stubGlobal('fetch', vi.fn(async () => {
        callCount++
        if (callCount < 3) {
          return makeErrorResponse(500)
        }
        return makeOkResponse(JSON.stringify({ events: [] }))
      }))

      const engine = new AIEngine(testConfig)
      const promise = engine.generateMonthlyEvents(context)

      // Advance timers for retries
      await vi.runAllTimersAsync()
      const events = await promise

      expect(callCount).toBe(3)
      expect(events).toHaveLength(0)
    })

    it('does NOT retry on 4xx errors (except 429)', async () => {
      const context = makeWorldContext()
      let callCount = 0

      vi.stubGlobal('fetch', vi.fn(async () => {
        callCount++
        return makeErrorResponse(401)
      }))

      const engine = new AIEngine(testConfig)
      await expect(engine.generateMonthlyEvents(context)).rejects.toMatchObject({
        type: 'HTTP_ERROR',
        status: 401,
      })

      expect(callCount).toBe(1) // No retries for 4xx
    })

    it('does NOT retry on 403 errors', async () => {
      const context = makeWorldContext()
      let callCount = 0

      vi.stubGlobal('fetch', vi.fn(async () => {
        callCount++
        return makeErrorResponse(403)
      }))

      const engine = new AIEngine(testConfig)
      await expect(engine.generateMonthlyEvents(context)).rejects.toMatchObject({
        type: 'HTTP_ERROR',
        status: 403,
      })

      expect(callCount).toBe(1)
    })

    it('retries on 429 (rate limit) errors', async () => {
      const context = makeWorldContext()
      let callCount = 0

      vi.stubGlobal('fetch', vi.fn(async () => {
        callCount++
        if (callCount < 2) {
          return makeErrorResponse(429)
        }
        return makeOkResponse(JSON.stringify({ events: [] }))
      }))

      const engine = new AIEngine(testConfig)
      const promise = engine.generateMonthlyEvents(context)
      await vi.runAllTimersAsync()
      const events = await promise

      expect(callCount).toBe(2)
      expect(events).toHaveLength(0)
    })

    it('retries up to 3 times on 5xx then throws', async () => {
      const context = makeWorldContext()
      let callCount = 0

      vi.stubGlobal('fetch', vi.fn(async () => {
        callCount++
        return makeErrorResponse(503)
      }))

      const engine = new AIEngine(testConfig)

      // Run the promise and timers concurrently
      let caughtError: unknown = null
      const promise = engine.generateMonthlyEvents(context).catch((err) => {
        caughtError = err
      })
      await vi.runAllTimersAsync()
      await promise

      expect(caughtError).toMatchObject({ type: 'HTTP_ERROR', status: 503 })
      expect(callCount).toBe(4) // 1 initial + 3 retries
    })
  })

  // ── Timeout handling ──────────────────────────────────────────────────────

  describe('timeout handling', () => {
    it('throws TIMEOUT_ERROR when fetch receives an AbortError', async () => {
      const context = makeWorldContext()

      // Simulate fetch throwing an AbortError immediately (as if the signal was already aborted)
      vi.stubGlobal('fetch', vi.fn(async () => {
        const err = new Error('The operation was aborted')
        err.name = 'AbortError'
        throw err
      }))

      const engine = new AIEngine(testConfig)
      await expect(engine.generateMonthlyEvents(context)).rejects.toMatchObject({
        type: 'TIMEOUT_ERROR',
      })
    })
  })

  // ── JSON parse error triggers retry with strict JSON prompt ───────────────

  describe('JSON parse error handling', () => {
    it('retries with strict JSON prompt when first response is invalid JSON', async () => {
      const context = makeWorldContext()
      let callCount = 0
      const capturedBodies: string[] = []

      vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
        callCount++
        capturedBodies.push(init.body as string)
        if (callCount === 1) {
          // First call returns invalid JSON
          return makeOkResponse('这不是JSON格式的内容，是普通文字。')
        }
        // Second call returns valid JSON
        return makeOkResponse(JSON.stringify({ events: [] }))
      }))

      const engine = new AIEngine(testConfig)
      const events = await engine.generateMonthlyEvents(context)

      expect(callCount).toBe(2)
      expect(events).toHaveLength(0)
      // Second request should contain strict JSON instruction
      expect(capturedBodies[1]).toContain('JSON')
    })

    it('throws JSON_PARSE_ERROR when both attempts return invalid JSON', async () => {
      const context = makeWorldContext()

      vi.stubGlobal('fetch', vi.fn(async () => {
        return makeOkResponse('这不是JSON格式的内容')
      }))

      const engine = new AIEngine(testConfig)
      await expect(engine.generateMonthlyEvents(context)).rejects.toMatchObject({
        type: 'JSON_PARSE_ERROR',
      })
    })
  })

  // ── generateInitialWorld ──────────────────────────────────────────────────

  describe('generateInitialWorld', () => {
    it('parses factions and NPCs from AI response', async () => {
      const responseJSON = JSON.stringify({
        factions: [
          { name: '峨眉派', philosophy: '慈悲', region: '四川', prestige: 70, status: 'normal', members: ['张无忌'] },
          { name: '武当派', philosophy: '道法', region: '湖北', prestige: 80, status: 'thriving', members: ['张三丰'] },
          { name: '少林寺', philosophy: '禅武', region: '河南', prestige: 90, status: 'thriving', members: [] },
          { name: '明教', philosophy: '光明', region: '西域', prestige: 60, status: 'normal', members: [] },
          { name: '丐帮', philosophy: '义气', region: '各地', prestige: 75, status: 'normal', members: [] },
        ],
        npcs: [
          {
            name: '张无忌',
            factionName: '峨眉派',
            martialLevel: 9,
            traits: ['仁义', '勇敢', '善良'],
            innerState: { goal: '保护明教', emotion: '坚定', attitudes: {} },
            relationships: {},
          },
          {
            name: '张三丰',
            factionName: '武当派',
            martialLevel: 10,
            traits: ['睿智', '慈祥', '超然'],
            innerState: { goal: '传承武当', emotion: '平静', attitudes: {} },
            relationships: {},
          },
        ],
      })

      vi.stubGlobal('fetch', vi.fn(async () => makeOkResponse(responseJSON)))

      const engine = new AIEngine(testConfig)
      const world = await engine.generateInitialWorld()

      expect(world.factions).toHaveLength(5)
      expect(world.npcs).toHaveLength(2)
      expect(world.factions[0].name).toBe('峨眉派')
      expect(world.npcs[0].name).toBe('张无忌')
      // NPC should be linked to faction
      expect(world.npcs[0].factionId).toBe(world.factions[0].id)
    })

    it('assigns unique IDs to all factions and NPCs', async () => {
      const responseJSON = JSON.stringify({
        factions: [
          { name: '峨眉派', philosophy: '慈悲', region: '四川', prestige: 70, status: 'normal', members: [] },
          { name: '武当派', philosophy: '道法', region: '湖北', prestige: 80, status: 'normal', members: [] },
          { name: '少林寺', philosophy: '禅武', region: '河南', prestige: 90, status: 'normal', members: [] },
          { name: '明教', philosophy: '光明', region: '西域', prestige: 60, status: 'normal', members: [] },
          { name: '丐帮', philosophy: '义气', region: '各地', prestige: 75, status: 'normal', members: [] },
        ],
        npcs: [
          { name: 'NPC1', factionName: null, martialLevel: 5, traits: ['a', 'b', 'c'], innerState: { goal: '', emotion: '', attitudes: {} }, relationships: {} },
          { name: 'NPC2', factionName: null, martialLevel: 5, traits: ['a', 'b', 'c'], innerState: { goal: '', emotion: '', attitudes: {} }, relationships: {} },
        ],
      })

      vi.stubGlobal('fetch', vi.fn(async () => makeOkResponse(responseJSON)))

      const engine = new AIEngine(testConfig)
      const world = await engine.generateInitialWorld()

      const factionIds = world.factions.map((f) => f.id)
      const npcIds = world.npcs.map((n) => n.id)
      const allIds = [...factionIds, ...npcIds]

      // All IDs should be unique
      expect(new Set(allIds).size).toBe(allIds.length)
    })

    it('clamps prestige to 0-100 range', async () => {
      const responseJSON = JSON.stringify({
        factions: [
          { name: '峨眉派', philosophy: '慈悲', region: '四川', prestige: 150, status: 'normal', members: [] },
          { name: '武当派', philosophy: '道法', region: '湖北', prestige: -20, status: 'normal', members: [] },
          { name: '少林寺', philosophy: '禅武', region: '河南', prestige: 90, status: 'normal', members: [] },
          { name: '明教', philosophy: '光明', region: '西域', prestige: 60, status: 'normal', members: [] },
          { name: '丐帮', philosophy: '义气', region: '各地', prestige: 75, status: 'normal', members: [] },
        ],
        npcs: [],
      })

      vi.stubGlobal('fetch', vi.fn(async () => makeOkResponse(responseJSON)))

      const engine = new AIEngine(testConfig)
      const world = await engine.generateInitialWorld()

      expect(world.factions[0].prestige).toBe(100)
      expect(world.factions[1].prestige).toBe(0)
    })
  })

  // ── updateNPCInnerState ───────────────────────────────────────────────────

  describe('updateNPCInnerState', () => {
    it('parses NPC inner state from AI response', async () => {
      const npc = makeNPC()
      const events: GameEvent[] = []

      const responseJSON = JSON.stringify({
        goal: '寻找九阳神功',
        emotion: '迷茫',
        attitudes: { 'npc-2': '敬重' },
      })

      vi.stubGlobal('fetch', vi.fn(async () => makeOkResponse(responseJSON)))

      const engine = new AIEngine(testConfig)
      const state = await engine.updateNPCInnerState(npc, events)

      expect(state.goal).toBe('寻找九阳神功')
      expect(state.emotion).toBe('迷茫')
      expect(state.attitudes['npc-2']).toBe('敬重')
    })

    it('includes NPC name in prompt', async () => {
      const npc = makeNPC({ name: '令狐冲' })
      const events: GameEvent[] = []

      let capturedBody: string | null = null
      vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
        capturedBody = init.body as string
        return makeOkResponse(JSON.stringify({ goal: '', emotion: '', attitudes: {} }))
      }))

      const engine = new AIEngine(testConfig)
      await engine.updateNPCInnerState(npc, events)

      expect(capturedBody).toContain('令狐冲')
    })
  })

  // ── testConnection ────────────────────────────────────────────────────────

  describe('testConnection', () => {
    it('returns success: true on successful API call', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => makeOkResponse('{"choices":[{"message":{"content":"ok"}}]}')))

      const engine = new AIEngine(testConfig)
      const result = await engine.testConnection()

      expect(result.success).toBe(true)
    })

    it('returns success: false with error message on failure', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => makeErrorResponse(401)))

      const engine = new AIEngine(testConfig)
      const result = await engine.testConnection()

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
    })
  })

  // ── API URL construction ──────────────────────────────────────────────────

  describe('API URL construction', () => {
    it('calls the correct endpoint URL', async () => {
      const context = makeWorldContext()
      let capturedUrl: string | null = null

      vi.stubGlobal('fetch', vi.fn(async (url: string) => {
        capturedUrl = url
        return makeOkResponse(JSON.stringify({ events: [] }))
      }))

      const engine = new AIEngine({ ...testConfig, apiUrl: 'https://custom.api.com/v1' })
      await engine.generateMonthlyEvents(context)

      expect(capturedUrl).toBe('https://custom.api.com/v1/chat/completions')
    })

    it('handles trailing slash in base URL', async () => {
      const context = makeWorldContext()
      let capturedUrl: string | null = null

      vi.stubGlobal('fetch', vi.fn(async (url: string) => {
        capturedUrl = url
        return makeOkResponse(JSON.stringify({ events: [] }))
      }))

      const engine = new AIEngine({ ...testConfig, apiUrl: 'https://custom.api.com/v1/' })
      await engine.generateMonthlyEvents(context)

      expect(capturedUrl).toBe('https://custom.api.com/v1/chat/completions')
    })
  })
})
