/**
 * ConfigWizard.vue component tests
 * Tests: form validation, test connection flow, error messages, configured event
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import ConfigWizard from './ConfigWizard.vue'

// Mock vue-router
const mockPush = vi.fn()
const mockRoute = { path: '/config' }
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useRoute: () => mockRoute,
}))

// Mock ConfigManager module
vi.mock('../engine/ConfigManager', () => {
  const mockTestConnection = vi.fn()
  const mockSaveConfig = vi.fn()
  return {
    configManager: {
      testConnection: mockTestConnection,
      saveConfig: mockSaveConfig,
      loadConfig: vi.fn().mockReturnValue(null),
      isConfigured: vi.fn().mockReturnValue(false),
    },
  }
})

// Mock StorageLayer
vi.mock('../storage/StorageLayer', () => ({
  StorageLayer: vi.fn().mockImplementation(() => ({
    saveGameState: vi.fn().mockResolvedValue(undefined),
    saveEvents: vi.fn().mockResolvedValue(undefined),
  })),
}))

// Mock defaultWorld
vi.mock('../data/defaultWorld', () => ({
  createInitialWorldState: vi.fn().mockReturnValue({}),
  createInitialEvents: vi.fn().mockReturnValue([]),
}))

// Import the mocked configManager so we can control it in tests
import { configManager } from '../engine/ConfigManager'

const mockedConfigManager = configManager as {
  testConnection: ReturnType<typeof vi.fn>
  saveConfig: ReturnType<typeof vi.fn>
}

describe('ConfigWizard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // ─── Form validation: empty fields ───────────────────────────────────────

  it('shows error messages when all fields are empty and form is submitted', async () => {
    const wrapper = mount(ConfigWizard)

    // Submit the form without filling in any fields
    await wrapper.find('form').trigger('submit')

    expect(wrapper.text()).toContain('API 地址不能为空')
    expect(wrapper.text()).toContain('API 密钥不能为空')
    expect(wrapper.text()).toContain('模型名称不能为空')
  })

  it('shows error for empty API URL field on blur', async () => {
    const wrapper = mount(ConfigWizard)

    await wrapper.find('#apiUrl').trigger('blur')

    expect(wrapper.text()).toContain('API 地址不能为空')
  })

  it('shows error for empty API Key field on blur', async () => {
    const wrapper = mount(ConfigWizard)

    await wrapper.find('#apiKey').trigger('blur')

    expect(wrapper.text()).toContain('API 密钥不能为空')
  })

  it('shows error for empty model name field on blur', async () => {
    const wrapper = mount(ConfigWizard)

    await wrapper.find('#modelName').trigger('blur')

    expect(wrapper.text()).toContain('模型名称不能为空')
  })

  // ─── Form validation: invalid URL ────────────────────────────────────────

  it('shows error when API URL does not start with http:// or https://', async () => {
    const wrapper = mount(ConfigWizard)

    await wrapper.find('#apiUrl').setValue('ftp://example.com')
    await wrapper.find('#apiUrl').trigger('blur')

    expect(wrapper.text()).toContain('API 地址格式不正确')
  })

  it('accepts a valid https:// URL', async () => {
    const wrapper = mount(ConfigWizard)

    await wrapper.find('#apiUrl').setValue('https://api.openai.com/v1')
    await wrapper.find('#apiUrl').trigger('blur')

    expect(wrapper.text()).not.toContain('API 地址格式不正确')
    expect(wrapper.text()).not.toContain('API 地址不能为空')
  })

  it('accepts a valid http:// URL', async () => {
    const wrapper = mount(ConfigWizard)

    await wrapper.find('#apiUrl').setValue('http://localhost:8080/v1')
    await wrapper.find('#apiUrl').trigger('blur')

    expect(wrapper.text()).not.toContain('API 地址格式不正确')
  })

  // ─── Test connection button: loading state ────────────────────────────────

  it('shows loading state while test connection is in progress', async () => {
    // Make testConnection hang (never resolve during this test)
    let resolveConnection!: (value: { success: boolean }) => void
    mockedConfigManager.testConnection.mockReturnValue(
      new Promise((resolve) => {
        resolveConnection = resolve
      }),
    )

    const wrapper = mount(ConfigWizard)

    // Fill in valid form data
    await wrapper.find('#apiUrl').setValue('https://api.openai.com/v1')
    await wrapper.find('#apiKey').setValue('sk-test-key')
    await wrapper.find('#modelName').setValue('gpt-4o')

    // Submit the form
    await wrapper.find('form').trigger('submit')
    await wrapper.vm.$nextTick()

    // Should show loading state
    expect(wrapper.text()).toContain('正在感应天机')

    // Cleanup: resolve the promise
    resolveConnection({ success: false })
  })

  // ─── Test connection success ──────────────────────────────────────────────

  it('shows success message after successful connection', async () => {
    mockedConfigManager.testConnection.mockResolvedValue({ success: true })

    const wrapper = mount(ConfigWizard)

    await wrapper.find('#apiUrl').setValue('https://api.openai.com/v1')
    await wrapper.find('#apiKey').setValue('sk-test-key')
    await wrapper.find('#modelName').setValue('gpt-4o')

    await wrapper.find('form').trigger('submit')
    // Wait for async operations to complete
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('✓ 天机已通')
  })

  it('shows "踏入江湖" button after successful connection', async () => {
    mockedConfigManager.testConnection.mockResolvedValue({ success: true })

    const wrapper = mount(ConfigWizard)

    await wrapper.find('#apiUrl').setValue('https://api.openai.com/v1')
    await wrapper.find('#apiKey').setValue('sk-test-key')
    await wrapper.find('#modelName').setValue('gpt-4o')

    await wrapper.find('form').trigger('submit')
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.btn--start').exists()).toBe(true)
    expect(wrapper.find('.btn--start').text()).toBe('踏入江湖')
  })

  // ─── Test connection failure ──────────────────────────────────────────────

  it('shows network error message when connection fails with network error', async () => {
    mockedConfigManager.testConnection.mockResolvedValue({
      success: false,
      error: '网络不可达，请检查 API URL 是否正确',
    })

    const wrapper = mount(ConfigWizard)

    await wrapper.find('#apiUrl').setValue('https://api.example.com/v1')
    await wrapper.find('#apiKey').setValue('sk-test-key')
    await wrapper.find('#modelName').setValue('gpt-4o')

    await wrapper.find('form').trigger('submit')
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('网络不可达，请检查 API URL 是否正确')
  })

  it('shows auth error message when connection fails with auth error', async () => {
    mockedConfigManager.testConnection.mockResolvedValue({
      success: false,
      error: '认证失败，请检查 API Key 是否正确',
    })

    const wrapper = mount(ConfigWizard)

    await wrapper.find('#apiUrl').setValue('https://api.openai.com/v1')
    await wrapper.find('#apiKey').setValue('invalid-key')
    await wrapper.find('#modelName').setValue('gpt-4o')

    await wrapper.find('form').trigger('submit')
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('认证失败，请检查 API Key 是否正确')
  })

  it('shows model not found error message when model does not exist', async () => {
    mockedConfigManager.testConnection.mockResolvedValue({
      success: false,
      error: '模型不存在，请检查模型名称是否正确',
    })

    const wrapper = mount(ConfigWizard)

    await wrapper.find('#apiUrl').setValue('https://api.openai.com/v1')
    await wrapper.find('#apiKey').setValue('sk-test-key')
    await wrapper.find('#modelName').setValue('nonexistent-model')

    await wrapper.find('form').trigger('submit')
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('模型不存在，请检查模型名称是否正确')
  })

  it('shows the error message directly for other errors', async () => {
    mockedConfigManager.testConnection.mockResolvedValue({
      success: false,
      error: '请求失败（HTTP 500），请检查配置后重试',
    })

    const wrapper = mount(ConfigWizard)

    await wrapper.find('#apiUrl').setValue('https://api.openai.com/v1')
    await wrapper.find('#apiKey').setValue('sk-test-key')
    await wrapper.find('#modelName').setValue('gpt-4o')

    await wrapper.find('form').trigger('submit')
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('请求失败（HTTP 500），请检查配置后重试')
  })

  // ─── Configured event ─────────────────────────────────────────────────────

  it('navigates to game page when user clicks "踏入江湖" after successful connection', async () => {
    mockedConfigManager.testConnection.mockResolvedValue({ success: true })

    const wrapper = mount(ConfigWizard)

    await wrapper.find('#apiUrl').setValue('https://api.openai.com/v1')
    await wrapper.find('#apiKey').setValue('sk-test-key')
    await wrapper.find('#modelName').setValue('gpt-4o')

    // Test connection
    await wrapper.find('form').trigger('submit')
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()

    // Click "踏入江湖"
    await wrapper.find('.btn--start').trigger('click')

    expect(mockPush).toHaveBeenCalledWith('/')
  })

  it('does not navigate before clicking "踏入江湖"', async () => {
    mockedConfigManager.testConnection.mockResolvedValue({ success: true })

    const wrapper = mount(ConfigWizard)

    await wrapper.find('#apiUrl').setValue('https://api.openai.com/v1')
    await wrapper.find('#apiKey').setValue('sk-test-key')
    await wrapper.find('#modelName').setValue('gpt-4o')

    await wrapper.find('form').trigger('submit')
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()

    // Don't click "踏入江湖" yet
    expect(mockPush).not.toHaveBeenCalled()
  })

  // ─── Does not call testConnection when form is invalid ────────────────────

  it('does not call testConnection when form fields are empty', async () => {
    const wrapper = mount(ConfigWizard)

    await wrapper.find('form').trigger('submit')

    expect(mockedConfigManager.testConnection).not.toHaveBeenCalled()
  })
})
