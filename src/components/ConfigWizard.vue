<template>
  <div class="config-wizard">
    <div class="wizard-card">
      <h1 class="wizard-title">开启天机</h1>
      <p class="wizard-subtitle">请接入天机阁，以启武侠江湖世界</p>

      <form class="wizard-form" @submit.prevent="handleTestConnection">
        <!-- API URL -->
        <div class="form-group">
          <label class="form-label" for="apiUrl">天机阁地址</label>
          <input
            id="apiUrl"
            v-model="form.apiUrl"
            type="text"
            class="form-input"
            :class="{ 'form-input--error': errors.apiUrl }"
            placeholder="https://api.openai.com/v1"
            autocomplete="off"
            @blur="validateApiUrl"
          />
          <span v-if="errors.apiUrl" class="form-error">{{ errors.apiUrl }}</span>
        </div>

        <!-- API Key -->
        <div class="form-group">
          <label class="form-label" for="apiKey">天机密钥</label>
          <input
            id="apiKey"
            v-model="form.apiKey"
            type="password"
            class="form-input"
            :class="{ 'form-input--error': errors.apiKey }"
            placeholder="sk-..."
            autocomplete="off"
            @blur="validateApiKey"
          />
          <span v-if="errors.apiKey" class="form-error">{{ errors.apiKey }}</span>
        </div>

        <!-- Model Name -->
        <div class="form-group">
          <label class="form-label" for="modelName">功法名称</label>
          <input
            id="modelName"
            v-model="form.modelName"
            type="text"
            class="form-input"
            :class="{ 'form-input--error': errors.modelName }"
            placeholder="gpt-4o"
            autocomplete="off"
            @blur="validateModelName"
          />
          <span v-if="errors.modelName" class="form-error">{{ errors.modelName }}</span>
        </div>

        <!-- Connection result message -->
        <div v-if="connectionStatus !== 'idle'" class="connection-result">
          <span v-if="connectionStatus === 'loading'" class="connection-loading">
            正在感应天机…
          </span>
          <span v-else-if="connectionStatus === 'success'" class="connection-success">
            ✓ 天机已通
          </span>
          <span v-else-if="connectionStatus === 'error'" class="connection-error">
            {{ connectionError }}
          </span>
        </div>

        <!-- Test connection button -->
        <button
          type="submit"
          class="btn btn--primary"
          :disabled="connectionStatus === 'loading'"
          v-tooltip="'测试API连接是否正常'"
        >
          {{ connectionStatus === 'loading' ? '感应中…' : '感应天机' }}
        </button>

        <!-- Start game button (shown after successful connection) -->
        <button
          v-if="connectionStatus === 'success'"
          type="button"
          class="btn btn--start"
          v-tooltip="'连接成功，开始你的江湖之旅'"
          @click="handleStartGame"
        >
          踏入江湖
        </button>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { configManager } from '../engine/ConfigManager'
import { StorageLayer } from '../storage/StorageLayer'
import { createInitialWorldState, createInitialEvents } from '../data/defaultWorld'
import type { AIConfig } from '../types'

const router = useRouter()
const route = useRoute()

// ─── Emits ───────────────────────────────────────────────────────────────────

const emit = defineEmits<{
  configured: []
}>()

// ─── Form state ──────────────────────────────────────────────────────────────

const savedConfig = configManager.loadConfig()
const form = reactive<AIConfig>({
  apiUrl: savedConfig?.apiUrl ?? '',
  apiKey: savedConfig?.apiKey ?? '',
  modelName: savedConfig?.modelName ?? '',
})

const errors = reactive({
  apiUrl: '',
  apiKey: '',
  modelName: '',
})

type ConnectionStatus = 'idle' | 'loading' | 'success' | 'error'
const connectionStatus = ref<ConnectionStatus>('idle')
const connectionError = ref('')

// ─── Validation ──────────────────────────────────────────────────────────────

function validateApiUrl(): boolean {
  if (!form.apiUrl.trim()) {
    errors.apiUrl = 'API 地址不能为空'
    return false
  }
  if (!/^https?:\/\/.+/.test(form.apiUrl.trim())) {
    errors.apiUrl = 'API 地址格式不正确，必须以 http:// 或 https:// 开头'
    return false
  }
  errors.apiUrl = ''
  return true
}

function validateApiKey(): boolean {
  if (!form.apiKey.trim()) {
    errors.apiKey = 'API 密钥不能为空'
    return false
  }
  errors.apiKey = ''
  return true
}

function validateModelName(): boolean {
  if (!form.modelName.trim()) {
    errors.modelName = '模型名称不能为空'
    return false
  }
  errors.modelName = ''
  return true
}

function validateAll(): boolean {
  const urlOk = validateApiUrl()
  const keyOk = validateApiKey()
  const modelOk = validateModelName()
  return urlOk && keyOk && modelOk
}

// ─── Actions ─────────────────────────────────────────────────────────────────

async function handleTestConnection() {
  if (!validateAll()) return

  connectionStatus.value = 'loading'
  connectionError.value = ''

  try {
    const result = await configManager.testConnection({
      apiUrl: form.apiUrl.trim(),
      apiKey: form.apiKey.trim(),
      modelName: form.modelName.trim(),
    })

    if (result.success) {
      // Save config on success
      configManager.saveConfig({
        apiUrl: form.apiUrl.trim(),
        apiKey: form.apiKey.trim(),
        modelName: form.modelName.trim(),
      })
      connectionStatus.value = 'success'
    } else {
      connectionStatus.value = 'error'
      connectionError.value = mapErrorMessage(result.error ?? '')
    }
  } catch {
    connectionStatus.value = 'error'
    connectionError.value = '网络不可达，请检查 API URL 是否正确'
  }
}

function mapErrorMessage(error: string): string {
  if (error.includes('网络不可达')) return '网络不可达，请检查 API URL 是否正确'
  if (error.includes('认证失败')) return '认证失败，请检查 API Key 是否正确'
  if (error.includes('模型不存在')) return '模型不存在，请检查模型名称是否正确'
  return error
}

function handleStartGame() {
  // 标记已配置
  localStorage.setItem('wuxia_configured', 'true')

  // If embedded in SettingsModal (already on /), just emit configured
  if (route.path === '/') {
    emit('configured')
    return
  }

  // 标记首次进入，跳过"继续游戏"弹窗
  localStorage.setItem('wuxia_first_entry', 'true')

  // 初始化默认世界数据到IndexedDB
  const storage = new StorageLayer()
  const initialState = createInitialWorldState()
  const initialEvents = createInitialEvents()

  // 保存世界状态
  storage.saveGameState(initialState).catch((err) => {
    console.error('Failed to initialize world state:', err)
  })

  // 保存初始事件
  storage.saveEvents(initialEvents).catch((err) => {
    console.error('Failed to initialize events:', err)
  })

  // 跳转到游戏主页
  router.push('/')
}
</script>

<style scoped>
.config-wizard {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--ink-jiao, #0a0a0f);
  padding: 2rem;
  background-image:
    radial-gradient(ellipse at 50% 50%, rgba(200, 180, 150, 0.03) 0%, transparent 50%);
}

.wizard-card {
  background: linear-gradient(180deg, #1a1510 0%, #221c14 50%, #1a1510 100%);
  border: 1px solid #c0392b22;
  border-top: 2px solid #c0392b44;
  padding: 2.5rem;
  width: 100%;
  max-width: 480px;
  box-shadow:
    0 4px 32px rgba(0, 0, 0, 0.6),
    inset 0 0 25px rgba(0, 0, 0, 0.15);
  position: relative;
}

.wizard-card::after {
  content: '';
  position: absolute;
  inset: 6px;
  border: 1px solid #c9b89608;
  pointer-events: none;
}

.wizard-title {
  font-size: 1.8rem;
  color: var(--cinnabar, #c0392b);
  margin: 0 0 0.5rem;
  text-align: center;
  letter-spacing: 0.12em;
  font-family: 'Ma Shan Zheng', serif;
}

.wizard-subtitle {
  color: var(--text-secondary, #c9b896);
  font-size: 0.88rem;
  text-align: center;
  margin: 0 0 2rem;
}

.wizard-form {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.form-label {
  color: var(--text-secondary, #c9b896);
  font-size: 0.88rem;
}

.form-input {
  background-color: #0a0a0f;
  border: 1px solid #c9b89622;
  color: var(--text-primary, #e8dcc8);
  font-size: 0.92rem;
  padding: 0.6rem 0.8rem;
  outline: none;
  transition: border-color 0.2s;
  font-family: 'Noto Serif SC', serif;
}

.form-input::placeholder {
  color: var(--text-faint, #5a5248);
}

.form-input:focus {
  border-color: var(--cinnabar, #c0392b);
}

.form-input--error {
  border-color: #e74c3c;
}

.form-error {
  color: #e74c3c;
  font-size: 0.8rem;
}

.connection-result {
  padding: 0.6rem 0.8rem;
  font-size: 0.88rem;
  background-color: #0a0a0f;
  border: 1px solid #c9b89611;
}

.connection-loading {
  color: var(--text-secondary, #c9b896);
}

.connection-success {
  color: var(--jade, #27ae60);
}

.connection-error {
  color: #e74c3c;
}

.btn {
  border: none;
  cursor: pointer;
  font-size: 0.95rem;
  padding: 0.65rem 1.5rem;
  transition: all 0.2s;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.08em;
}

.btn:disabled {
  cursor: not-allowed;
  opacity: 0.35;
}

.btn--primary {
  background: transparent;
  border: 2px solid var(--cinnabar, #c0392b);
  color: var(--cinnabar, #c0392b);
  position: relative;
}

.btn--primary::after {
  content: '';
  position: absolute;
  inset: -4px;
  border: 1px solid #c0392b22;
  pointer-events: none;
}

.btn--primary:hover:not(:disabled) {
  background-color: #c0392b15;
}

.btn--start {
  background: transparent;
  border: 2px solid var(--jade, #27ae60);
  color: var(--jade, #27ae60);
}

.btn--start:hover {
  background-color: #27ae6015;
}
</style>
