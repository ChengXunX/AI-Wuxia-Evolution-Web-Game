// ConfigManager: Handles encrypted storage and retrieval of AI configuration
// Uses XOR + Base64 obfuscation for API Key storage in localStorage

import type { AIConfig, TestResult } from '../types'

const STORAGE_KEY = 'wuxia_config'
const XOR_KEY = 'wuxia_secret_2024'

/**
 * XOR-obfuscate a string using the given key, then Base64-encode the result.
 */
function encrypt(text: string): string {
  const keyChars = XOR_KEY.split('')
  const xored = text
    .split('')
    .map((char, i) => char.charCodeAt(0) ^ keyChars[i % keyChars.length].charCodeAt(0))
    .map((code) => String.fromCharCode(code))
    .join('')
  return btoa(xored)
}

/**
 * Base64-decode then reverse the XOR obfuscation to recover the original string.
 */
function decrypt(encoded: string): string {
  const xored = atob(encoded)
  const keyChars = XOR_KEY.split('')
  return xored
    .split('')
    .map((char, i) => char.charCodeAt(0) ^ keyChars[i % keyChars.length].charCodeAt(0))
    .map((code) => String.fromCharCode(code))
    .join('')
}

/** Stored shape: apiKey is encrypted, other fields are plain */
interface StoredConfig {
  apiUrl: string
  apiKey: string // encrypted
  modelName: string
}

export class ConfigManager {
  /**
   * Encrypt the apiKey and persist the full config to localStorage.
   */
  saveConfig(config: AIConfig): void {
    const stored: StoredConfig = {
      apiUrl: config.apiUrl,
      apiKey: encrypt(config.apiKey),
      modelName: config.modelName,
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
  }

  /**
   * Load config from localStorage and decrypt the apiKey.
   * Returns null if no config is stored or if parsing fails.
   */
  loadConfig(): AIConfig | null {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null

    try {
      const stored: StoredConfig = JSON.parse(raw)
      return {
        apiUrl: stored.apiUrl,
        apiKey: decrypt(stored.apiKey),
        modelName: stored.modelName,
      }
    } catch {
      return null
    }
  }

  /**
   * Returns true if a valid (non-empty) config exists in localStorage.
   */
  isConfigured(): boolean {
    const config = this.loadConfig()
    if (!config) return false
    return (
      config.apiUrl.trim().length > 0 &&
      config.apiKey.trim().length > 0 &&
      config.modelName.trim().length > 0
    )
  }

  /**
   * Send a minimal test request to verify API connectivity.
   * Returns { success: true } on HTTP 200, or { success: false, error: '...' } otherwise.
   */
  async testConnection(config: AIConfig): Promise<TestResult> {
    const url = `${config.apiUrl.replace(/\/$/, '')}/chat/completions`

    let response: Response
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.modelName,
          messages: [{ role: 'user', content: 'test' }],
          max_tokens: 1,
        }),
      })
    } catch {
      return { success: false, error: '网络不可达，请检查 API URL 是否正确' }
    }

    if (response.ok) {
      return { success: true }
    }

    switch (response.status) {
      case 401:
        return { success: false, error: '认证失败，请检查 API Key 是否正确' }
      case 404:
        return { success: false, error: '模型不存在，请检查模型名称是否正确' }
      default:
        return {
          success: false,
          error: `请求失败（HTTP ${response.status}），请检查配置后重试`,
        }
    }
  }
}

export const configManager = new ConfigManager()
