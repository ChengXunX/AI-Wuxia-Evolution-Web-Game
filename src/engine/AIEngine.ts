// AIEngine: Handles all AI API calls, prompt construction, and response parsing
// Implements Tasks 5.1 through 5.8

import type {
  AIConfig,
  Faction,
  GameEvent,
  InitialWorldData,
  NPC,
  NPCInnerState,
  PlayerIntervention,
  TestResult,
  WorldContext,
} from '../types'

// ─── Interface ────────────────────────────────────────────────────────────────

export interface AIEngineInterface {
  generateInitialWorld(): Promise<InitialWorldData>
  generateMonthlyEvents(context: WorldContext): Promise<GameEvent[]>
  updateNPCInnerState(npc: NPC, recentEvents: GameEvent[]): Promise<NPCInnerState>
  generateMonthlyEventsWithIntervention(
    context: WorldContext,
    intervention: PlayerIntervention
  ): Promise<GameEvent[]>
  testConnection(): Promise<TestResult>
  /** Tokens consumed by the last API call */
  readonly lastTokensUsed: number
}

// ─── Structured error types ───────────────────────────────────────────────────

export interface AIError {
  type: 'JSON_PARSE_ERROR' | 'HTTP_ERROR' | 'NETWORK_ERROR' | 'TIMEOUT_ERROR'
  message: string
  status?: number
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Simple string similarity: returns true if one string contains the other (case-insensitive) */
function stringsOverlap(a: string, b: string): boolean {
  const la = a.toLowerCase()
  const lb = b.toLowerCase()
  return la.includes(lb) || lb.includes(la)
}

/**
 * Fuzzy match an AI-returned name against a list of known names.
 * Returns the best matching known name, or null if no match found.
 * Task 5.8: use simple string similarity (containment check).
 */
export function fuzzyMatch(aiName: string, knownNames: string[]): string | null {
  if (!aiName || knownNames.length === 0) return null
  for (const known of knownNames) {
    if (stringsOverlap(aiName, known)) {
      return known
    }
  }
  return null
}

/**
 * Build context events: filter to only events within the last 12 months.
 * Task 5.4 / Property 8: month > currentMonth - 12
 */
export function buildContextEvents(events: GameEvent[], currentMonth: number): GameEvent[] {
  return events.filter((e) => e.month > currentMonth - 12)
}

/** Generate a simple unique ID using crypto.randomUUID if available, else a counter */
let _idCounter = 0
function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `id-${Date.now()}-${++_idCounter}`
}

/** Format game time as "第X年第X月" */
function formatGameTime(month: number): string {
  const year = Math.ceil(month / 12)
  const monthInYear = ((month - 1) % 12) + 1
  return `第${year}年第${monthInYear}月`
}

// ─── AIEngine class ───────────────────────────────────────────────────────────

export class AIEngine implements AIEngineInterface {
  private readonly baseUrl: string
  private _lastTokensUsed = 0

  constructor(private config: AIConfig) {
    this.baseUrl = config.apiUrl.replace(/\/$/, '')
  }

  /** Get tokens consumed by the last API call */
  get lastTokensUsed(): number {
    return this._lastTokensUsed
  }

  // ── Task 5.1: Basic HTTP client with 90s timeout ──────────────────────────

  /**
   * Call the OpenAI-compatible chat completions endpoint.
   * Handles 90-second timeout via AbortController.
   */
  private async callAPI(
    messages: Array<{ role: string; content: string }>,
    signal?: AbortSignal
  ): Promise<string> {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 90_000)

    // If an external signal is provided, chain it
    const combinedSignal = signal
      ? (() => {
          const combined = new AbortController()
          signal.addEventListener('abort', () => combined.abort())
          controller.signal.addEventListener('abort', () => combined.abort())
          return combined.signal
        })()
      : controller.signal

    let response: Response
    try {
      response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          model: this.config.modelName,
          messages,
          temperature: 0.5,
          max_tokens: 4000,
        }),
        signal: combinedSignal,
      })
    } catch (err: unknown) {
      clearTimeout(timeoutId)
      const error = err as Error
      if (error.name === 'AbortError') {
        const aiErr: AIError = { type: 'TIMEOUT_ERROR', message: 'AI 请求超时（90秒）' }
        throw aiErr
      }
      const aiErr: AIError = { type: 'NETWORK_ERROR', message: `网络错误：${error.message}` }
      throw aiErr
    }

    clearTimeout(timeoutId)

    if (!response.ok) {
      const aiErr: AIError = {
        type: 'HTTP_ERROR',
        message: `HTTP 错误：${response.status}`,
        status: response.status,
      }
      throw aiErr
    }

    const data = await response.json()
    const message = data.choices?.[0]?.message
    // Thinking models (e.g. mimo-v2.5) may put output in reasoning_content
    // when content is empty. Try content first, fall back to reasoning_content.
    let content: string = message?.content ?? ''
    if (!content && message?.reasoning_content) {
      // Extract JSON from the end of reasoning_content (the actual output)
      content = message.reasoning_content
    }

    // Extract token usage from API response
    if (data.usage?.total_tokens) {
      this._lastTokensUsed = data.usage.total_tokens
    } else if (data.usage?.completion_tokens_details?.reasoning_tokens) {
      // Some APIs report reasoning tokens separately
      this._lastTokensUsed = (data.usage.prompt_tokens ?? 0) + data.usage.completion_tokens_details.reasoning_tokens
    } else {
      // Heuristic estimate: ~1.5 chars per token for Chinese text
      const totalChars = messages.reduce((sum, m) => sum + m.content.length, 0) + content.length
      this._lastTokensUsed = Math.ceil(totalChars / 1.5)
    }

    return content
  }

  // ── Task 5.2: Retry logic with exponential backoff ────────────────────────

  /**
   * Retry wrapper: exponential backoff 1s, 2s, 4s; max 3 retries.
   * 4xx errors (except 429) are NOT retried.
   * 5xx errors and network errors ARE retried.
   */
  private async callWithRetry(
    messages: Array<{ role: string; content: string }>
  ): Promise<string> {
    const delays = [1000, 2000, 4000]
    let lastError: AIError | null = null

    for (let attempt = 0; attempt <= 3; attempt++) {
      try {
        return await this.callAPI(messages)
      } catch (err: unknown) {
        const aiErr = err as AIError
        lastError = aiErr

        // Determine if we should retry
        const shouldRetry = this.shouldRetry(aiErr)
        if (!shouldRetry || attempt === 3) {
          throw aiErr
        }

        // Wait before retrying
        await new Promise((resolve) => setTimeout(resolve, delays[attempt]))
      }
    }

    throw lastError!
  }

  private shouldRetry(err: AIError): boolean {
    if (err.type === 'NETWORK_ERROR') {
      return true
    }
    // TIMEOUT_ERROR: do NOT retry (the request already timed out)
    if (err.type === 'TIMEOUT_ERROR') {
      return false
    }
    if (err.type === 'HTTP_ERROR' && err.status !== undefined) {
      // 429 (rate limit) should retry
      if (err.status === 429) return true
      // Other 4xx: do NOT retry
      if (err.status >= 400 && err.status < 500) return false
      // 5xx: retry
      if (err.status >= 500) return true
    }
    return false
  }

  // ── Task 5.7: JSON parse with fault tolerance ─────────────────────────────

  /**
   * Parse JSON from AI response. If it fails, retry once with a strict JSON prompt.
   * If still fails, throw a structured JSON_PARSE_ERROR.
   */
  private async parseJSONWithRetry<T>(
    messages: Array<{ role: string; content: string }>,
    extractor: (raw: string) => T
  ): Promise<T> {
    const raw = await this.callWithRetry(messages)

    try {
      return extractor(raw)
    } catch {
      // Retry once with strict JSON instruction
      const strictMessages = [
        ...messages,
        { role: 'assistant', content: raw },
        {
          role: 'user',
          content: '你的回复无法解析为JSON。请重新生成，只输出纯JSON对象，不要包含代码块标记（```）、解释文字或思考过程。直接以 { 开头。',
        },
      ]

      let raw2: string
      try {
        raw2 = await this.callWithRetry(strictMessages)
      } catch (retryErr) {
        const aiErr: AIError = {
          type: 'JSON_PARSE_ERROR',
          message: `AI 返回的内容无法解析为 JSON（重试后仍失败）`,
        }
        throw aiErr
      }

      try {
        return extractor(raw2)
      } catch {
        const aiErr: AIError = {
          type: 'JSON_PARSE_ERROR',
          message: `AI 返回的内容无法解析为 JSON（重试后仍失败）`,
        }
        throw aiErr
      }
    }
  }

  /**
   * Extract JSON from an AI response that may contain markdown fences,
   * explanations, thinking tags, or other non-JSON text.
   */
  private extractJSON(raw: string): unknown {
    let text = raw.trim()

    // 1. Strip markdown code fences (```json ... ``` or ``` ... ```)
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim()

    // 2. Strip <think>...</think> or similar XML-style tags
    text = text.replace(/<[^>]*>[\s\S]*?<\/[^>]*>/g, '').trim()

    // 3. Try direct parse first
    try {
      return JSON.parse(text)
    } catch { /* continue */ }

    // 4. Find the first { or [ and match to the corresponding } or ]
    const firstBrace = text.indexOf('{')
    const firstBracket = text.indexOf('[')
    let start = -1
    let endChar = ''
    let endSearchFrom = 0

    if (firstBrace === -1 && firstBracket === -1) {
      throw new Error('No JSON object or array found in response')
    }

    if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
      start = firstBrace
      endChar = '}'
      endSearchFrom = text.lastIndexOf('}')
    } else {
      start = firstBracket
      endChar = ']'
      endSearchFrom = text.lastIndexOf(']')
    }

    if (start === -1 || endSearchFrom === -1 || endSearchFrom <= start) {
      throw new Error('No matching JSON brackets found')
    }

    const candidate = text.slice(start, endSearchFrom + 1)
    try {
      return JSON.parse(candidate)
    } catch { /* continue */ }

    // 5. Try progressively shorter substrings from the end
    for (let i = endSearchFrom; i > start; i--) {
      if (text[i] === endChar) {
        try {
          return JSON.parse(text.slice(start, i + 1))
        } catch { /* keep trying */ }
      }
    }

    throw new Error('Failed to extract valid JSON from response')
  }

  // ── Task 5.3: generateInitialWorld() ─────────────────────────────────────

  async generateInitialWorld(): Promise<InitialWorldData> {
    const systemPrompt = `武侠创世引擎。输出JSON，无其他文字。`

    const userPrompt = `生成武侠江湖初始世界(5+门派,20+NPC)。
门派:name/philosophy/region/prestige(0-100)/status(thriving|normal|declining)
NPC:name/factionName(门派名|null)/martialLevel(1-10)/traits(3条)/innerState{goal,emotion,attitudes}/relationships{姓名:数值}
输出格式:{"factions":[{...}],"npcs":[{...}]}`

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ]

    return this.parseJSONWithRetry(messages, (raw) => {
      const data = this.extractJSON(raw) as {
        factions: Array<{
          name: string
          philosophy: string
          region: string
          prestige: number
          status: string
          members?: string[]
        }>
        npcs: Array<{
          name: string
          factionName: string | null
          martialLevel: number
          traits: string[]
          innerState: NPCInnerState
          relationships: Record<string, number>
        }>
      }

      // Build faction map for ID assignment
      const factionNameToId = new Map<string, string>()
      const factions: Faction[] = data.factions.map((f) => {
        const id = generateId()
        factionNameToId.set(f.name, id)
        return {
          id,
          name: f.name,
          philosophy: f.philosophy,
          region: f.region,
          prestige: Math.max(0, Math.min(100, f.prestige)),
          status: (['thriving', 'normal', 'declining', 'dissolved'].includes(f.status)
            ? f.status
            : 'normal') as Faction['status'],
          memberIds: [],
          leaderNpcId: null,
          foundedMonth: 1,
          dissolvedMonth: null,
        }
      })

      // Build NPC list
      const npcs: NPC[] = data.npcs.map((n) => {
        const id = generateId()
        const factionId = n.factionName ? (factionNameToId.get(n.factionName) ?? null) : null
        return {
          id,
          name: n.name,
          factionId,
          martialLevel: Math.max(1, Math.min(10, n.martialLevel)),
          traits: Array.isArray(n.traits) ? n.traits : [],
          innerState: n.innerState ?? { goal: '', emotion: '', attitudes: {} },
          relationships: n.relationships ?? {},
          status: 'alive' as const,
          diedMonth: null,
          eventHistory: [],
        }
      })

      // Populate faction memberIds
      for (const npc of npcs) {
        if (npc.factionId) {
          const faction = factions.find((f) => f.id === npc.factionId)
          if (faction) {
            faction.memberIds.push(npc.id)
          }
        }
      }

      // Assign first member as leader if no leader set
      for (const faction of factions) {
        if (faction.memberIds.length > 0 && !faction.leaderNpcId) {
          faction.leaderNpcId = faction.memberIds[0]
        }
      }

      return { factions, npcs }
    })
  }

  // ── Task 5.4: generateMonthlyEvents(context) ──────────────────────────────

  async generateMonthlyEvents(context: WorldContext): Promise<GameEvent[]> {
    const messages = this.buildMonthlyEventsMessages(context, null)
    return this.parseAndValidateEvents(messages, context)
  }

  // ── Task 5.5: generateMonthlyEventsWithIntervention(context, intervention) ─

  async generateMonthlyEventsWithIntervention(
    context: WorldContext,
    intervention: PlayerIntervention
  ): Promise<GameEvent[]> {
    const messages = this.buildMonthlyEventsMessages(context, intervention)
    return this.parseAndValidateEvents(messages, context)
  }

  /** Build the prompt messages for monthly event generation */
  private buildMonthlyEventsMessages(
    context: WorldContext,
    intervention: PlayerIntervention | null
  ): Array<{ role: string; content: string }> {
    const systemPrompt = `你是武侠江湖叙事引擎。根据当前世界状态，生成本月发生的事件。
规则：只输出一个JSON对象，不要输出任何其他文字或代码块标记。
要求：事件必须有具体情节，不能重复近期已发生的事件，不能使用"武林动态"等泛化标题。`

    // Filter events to last 12 months (Task 5.4 / Property 8)
    const recentEvents = buildContextEvents(context.recentEvents, context.currentMonth)

    // ── Token optimization: compact faction format ──
    const factionLines = context.factions
      .filter((f) => f.status !== 'dissolved')
      .map((f) => `${f.name}(${f.philosophy})声望${f.prestige}/${f.status}`)
      .join('；')

    // ── Token optimization: smart NPC selection (top 10) ──
    const sortedNpcs = [...context.npcs]
      .filter((n) => n.status === 'alive')
      .sort((a, b) => b.martialLevel - a.martialLevel)
      .slice(0, 10)

    const npcLines = sortedNpcs.map((n) => {
      const faction = context.factions.find((f) => f.id === n.factionId)
      const f = faction?.name ?? '散修'
      const t = n.traits.slice(0, 2).join('/')
      return `${n.name}(${f}武功${n.martialLevel}层,${t},目标:${n.innerState.goal})`
    }).join('；')

    // ── Token optimization: compact event history ──
    // Only last 3 months, titles only, to avoid duplicates
    const recentTitles = recentEvents
      .filter((e) => e.month > context.currentMonth - 3)
      .map((e) => e.title)

    let userPrompt = `时间：${formatGameTime(context.currentMonth)}

门派：${factionLines}

人物：${npcLines}

近期已发生事件（请勿重复）：${recentTitles.join('、') || '无'}`

    if (intervention) {
      userPrompt += `\n玩家密令：${intervention.content}`
    }

    userPrompt += `

生成0-3个新事件。要求：具体情节，不要泛化。只输出JSON：
{"events":[{"title":"具体标题","description":"一句话描述","type":"faction_conflict|hero_rise|martial_tournament|natural_disaster|other","involvedNpcs":["人物"],"involvedFactions":["门派"],"prestigeChanges":{"门派":数值}}]}`

    return [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ]
  }

  /** Parse and validate monthly events from AI response */
  private async parseAndValidateEvents(
    messages: Array<{ role: string; content: string }>,
    context: WorldContext
  ): Promise<GameEvent[]> {
    const knownFactionNames = context.factions.map((f) => f.name)
    const knownNpcNames = context.npcs.map((n) => n.name)

    return this.parseJSONWithRetry(messages, (raw) => {
      const data = this.extractJSON(raw) as {
        events: Array<Record<string, unknown>>
      }

      const events: GameEvent[] = (data.events ?? []).slice(0, 3).map((e) => {
        // Support both compact (t/d/tp/n/f/p) and full (title/description/type/...) formats
        const title = (e.t ?? e.title ?? '') as string
        const description = (e.d ?? e.description ?? '') as string
        const type = (e.tp ?? e.type ?? 'other') as string
        const involvedNpcs = (e.n ?? e.involvedNpcs ?? []) as string[]
        const involvedFactions = (e.f ?? e.involvedFactions ?? []) as string[]
        const prestigeChanges = (e.p ?? e.prestigeChanges ?? {}) as Record<string, number>

        // Fuzzy match NPC names to IDs
        const involvedNpcIds = involvedNpcs
          .map((aiName) => {
            const matched = fuzzyMatch(aiName, knownNpcNames)
            if (!matched) return null
            const npc = context.npcs.find((n) => n.name === matched)
            return npc?.id ?? null
          })
          .filter((id): id is string => id !== null)

        // Fuzzy match faction names to IDs
        const involvedFactionIds = involvedFactions
          .map((aiName) => {
            const matched = fuzzyMatch(aiName, knownFactionNames)
            if (!matched) return null
            const faction = context.factions.find((f) => f.name === matched)
            return faction?.id ?? null
          })
          .filter((id): id is string => id !== null)

        // Fuzzy match faction names in prestigeChanges
        const resolvedPrestigeChanges: Record<string, number> = {}
        for (const [aiName, change] of Object.entries(prestigeChanges)) {
          const matched = fuzzyMatch(aiName, knownFactionNames)
          if (matched) {
            const faction = context.factions.find((f) => f.name === matched)
            if (faction) {
              resolvedPrestigeChanges[faction.id] = change
            }
          }
        }

        const validTypes = [
          'faction_conflict',
          'hero_rise',
          'martial_tournament',
          'natural_disaster',
          'other',
        ]
        const eventType = validTypes.includes(type)
          ? (type as GameEvent['type'])
          : 'other'

        return {
          id: generateId(),
          month: context.currentMonth,
          title: title ?? '',
          description: description ?? '',
          type: eventType,
          involvedNpcIds,
          involvedFactionIds,
          prestigeChanges: resolvedPrestigeChanges,
          isPlayerIntervention: false,
        }
      })

      return events
    })
  }

  // ── Task 5.6: updateNPCInnerState(npc, recentEvents) ─────────────────────

  async updateNPCInnerState(npc: NPC, recentEvents: GameEvent[]): Promise<NPCInnerState> {
    const systemPrompt = `NPC心理引擎。输出JSON，无其他文字。`

    const eventSummary = recentEvents.slice(-3).map((e) => e.title)

    const userPrompt = `${npc.name}|L${npc.martialLevel}|${npc.traits.join('/')}|目标:${npc.innerState.goal}|情绪:${npc.innerState.emotion}|事件:${eventSummary.join('/') || '无'}→{"goal":"...","emotion":"...","attitudes":{}}`

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ]

    return this.parseJSONWithRetry(messages, (raw) => {
      const data = this.extractJSON(raw) as NPCInnerState
      return {
        goal: data.goal ?? npc.innerState.goal,
        emotion: data.emotion ?? npc.innerState.emotion,
        attitudes: data.attitudes ?? npc.innerState.attitudes,
      }
    })
  }

  // ── testConnection() ──────────────────────────────────────────────────────

  async testConnection(): Promise<TestResult> {
    const messages = [{ role: 'user', content: 'test' }]
    try {
      await this.callAPI(messages)
      return { success: true }
    } catch (err: unknown) {
      const aiErr = err as AIError
      return { success: false, error: aiErr.message }
    }
  }
}
