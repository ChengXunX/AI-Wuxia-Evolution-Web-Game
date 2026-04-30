import { describe, it, expect, beforeEach, vi } from 'vitest'
import * as fc from 'fast-check'
import { ConfigManager } from './ConfigManager'
import type { AIConfig } from '../types'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeConfig(overrides: Partial<AIConfig> = {}): AIConfig {
  return {
    apiUrl: 'https://api.openai.com/v1',
    apiKey: 'sk-test-key-12345',
    modelName: 'gpt-4o',
    ...overrides,
  }
}

// ─── Unit Tests ───────────────────────────────────────────────────────────────

describe('ConfigManager', () => {
  let manager: ConfigManager

  beforeEach(() => {
    localStorage.clear()
    manager = new ConfigManager()
  })

  // ── 2.4: Encrypt / decrypt round-trip ──────────────────────────────────────

  describe('saveConfig / loadConfig round-trip', () => {
    it('returns the original config after save then load', () => {
      const config = makeConfig()
      manager.saveConfig(config)
      const loaded = manager.loadConfig()
      expect(loaded).toEqual(config)
    })

    it('decrypts the apiKey correctly (stored value differs from plaintext)', () => {
      const config = makeConfig({ apiKey: 'super-secret-key' })
      manager.saveConfig(config)

      // The raw stored value should NOT contain the plaintext key
      const raw = localStorage.getItem('wuxia_config')!
      expect(raw).not.toContain('super-secret-key')

      // But loadConfig should return the original key
      const loaded = manager.loadConfig()
      expect(loaded?.apiKey).toBe('super-secret-key')
    })

    it('preserves apiUrl and modelName unchanged', () => {
      const config = makeConfig({ apiUrl: 'https://custom.api/v1', modelName: 'claude-3' })
      manager.saveConfig(config)
      const loaded = manager.loadConfig()
      expect(loaded?.apiUrl).toBe('https://custom.api/v1')
      expect(loaded?.modelName).toBe('claude-3')
    })

    it('handles apiKey with special characters', () => {
      const config = makeConfig({ apiKey: 'key!@#$%^&*()_+-=[]{}|;:,.<>?' })
      manager.saveConfig(config)
      const loaded = manager.loadConfig()
      expect(loaded?.apiKey).toBe('key!@#$%^&*()_+-=[]{}|;:,.<>?')
    })

    it('handles empty apiKey', () => {
      const config = makeConfig({ apiKey: '' })
      manager.saveConfig(config)
      const loaded = manager.loadConfig()
      expect(loaded?.apiKey).toBe('')
    })
  })

  // ── 2.4: isConfigured() logic ──────────────────────────────────────────────

  describe('isConfigured()', () => {
    it('returns false when no config is stored', () => {
      expect(manager.isConfigured()).toBe(false)
    })

    it('returns true when a valid config is stored', () => {
      manager.saveConfig(makeConfig())
      expect(manager.isConfigured()).toBe(true)
    })

    it('returns false when localStorage contains invalid JSON', () => {
      localStorage.setItem('wuxia_config', 'not-valid-json')
      expect(manager.isConfigured()).toBe(false)
    })

    it('returns false when apiUrl is empty', () => {
      manager.saveConfig(makeConfig({ apiUrl: '' }))
      expect(manager.isConfigured()).toBe(false)
    })

    it('returns false when apiKey is empty', () => {
      manager.saveConfig(makeConfig({ apiKey: '' }))
      expect(manager.isConfigured()).toBe(false)
    })

    it('returns false when modelName is empty', () => {
      manager.saveConfig(makeConfig({ modelName: '' }))
      expect(manager.isConfigured()).toBe(false)
    })

    it('returns false when apiUrl is whitespace only', () => {
      manager.saveConfig(makeConfig({ apiUrl: '   ' }))
      expect(manager.isConfigured()).toBe(false)
    })
  })

  // ── 2.4: loadConfig() edge cases ──────────────────────────────────────────

  describe('loadConfig()', () => {
    it('returns null when nothing is stored', () => {
      expect(manager.loadConfig()).toBeNull()
    })

    it('returns null when stored JSON is malformed', () => {
      localStorage.setItem('wuxia_config', '{broken json')
      expect(manager.loadConfig()).toBeNull()
    })
  })

  // ── 2.3: testConnection() ─────────────────────────────────────────────────

  describe('testConnection()', () => {
    it('returns success: true on HTTP 200', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }))
      const result = await manager.testConnection(makeConfig())
      expect(result).toEqual({ success: true })
      vi.unstubAllGlobals()
    })

    it('returns success: false with auth error on HTTP 401', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }))
      const result = await manager.testConnection(makeConfig())
      expect(result.success).toBe(false)
      expect(result.error).toContain('认证失败')
      vi.unstubAllGlobals()
    })

    it('returns success: false with model error on HTTP 404', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))
      const result = await manager.testConnection(makeConfig())
      expect(result.success).toBe(false)
      expect(result.error).toContain('模型不存在')
      vi.unstubAllGlobals()
    })

    it('returns success: false with generic error on other HTTP errors', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }))
      const result = await manager.testConnection(makeConfig())
      expect(result.success).toBe(false)
      expect(result.error).toContain('500')
      vi.unstubAllGlobals()
    })

    it('returns success: false with network error when fetch throws', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
      const result = await manager.testConnection(makeConfig())
      expect(result.success).toBe(false)
      expect(result.error).toContain('网络不可达')
      vi.unstubAllGlobals()
    })

    it('appends /chat/completions to the apiUrl (strips trailing slash)', async () => {
      const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 })
      vi.stubGlobal('fetch', fetchMock)
      await manager.testConnection(makeConfig({ apiUrl: 'https://api.openai.com/v1/' }))
      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.openai.com/v1/chat/completions',
        expect.any(Object),
      )
      vi.unstubAllGlobals()
    })
  })
})

// ─── Property-Based Tests (Task 2.5) ─────────────────────────────────────────

// Feature: ai-wuxia-world, Property 6: 游戏存档序列化往返一致性 (partial - config encryption)
describe('ConfigManager property tests', () => {
  let manager: ConfigManager

  beforeEach(() => {
    localStorage.clear()
    manager = new ConfigManager()
  })

  it('Property 6 (partial): for any valid AIConfig, saveConfig then loadConfig returns equivalent config', () => {
    // Arbitrary AIConfig generator
    const aiConfigArb = fc.record({
      apiUrl: fc.webUrl(),
      // Use printable ASCII strings for apiKey to avoid Base64 encoding issues with surrogate pairs
      apiKey: fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
      modelName: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
    })

    fc.assert(
      fc.property(aiConfigArb, (config) => {
        localStorage.clear()
        manager.saveConfig(config)
        const loaded = manager.loadConfig()

        // The loaded config must equal the original
        expect(loaded).not.toBeNull()
        expect(loaded?.apiUrl).toBe(config.apiUrl)
        expect(loaded?.apiKey).toBe(config.apiKey)
        expect(loaded?.modelName).toBe(config.modelName)
      }),
      { numRuns: 100 },
    )
  })

  it('Property 6 (partial): isConfigured() returns true for any non-empty config', () => {
    const nonEmptyConfigArb = fc.record({
      apiUrl: fc.webUrl(),
      apiKey: fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
      modelName: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
    })

    fc.assert(
      fc.property(nonEmptyConfigArb, (config) => {
        localStorage.clear()
        manager.saveConfig(config)
        expect(manager.isConfigured()).toBe(true)
      }),
      { numRuns: 100 },
    )
  })
})
