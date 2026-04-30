<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="visible" class="token-modal-overlay" @click.self="$emit('close')">
        <div class="token-modal" @keydown.esc="$emit('close')">
          <div class="token-modal__header">
            <h3 class="token-modal__title">天机内力 · 详情</h3>
            <button class="token-modal__close" @click="$emit('close')" v-tooltip="'关闭'">✕</button>
          </div>

          <div class="token-modal__body">
            <div class="token-row">
              <span class="token-row__label">累计消耗</span>
              <span class="token-row__value">{{ formatTokens(totalTokens) }}</span>
            </div>
            <div class="token-row">
              <span class="token-row__label">本月消耗</span>
              <span class="token-row__value">{{ formatTokens(monthTokens) }}</span>
            </div>
            <div class="token-row">
              <span class="token-row__label">AI 模型</span>
              <span class="token-row__value token-row__value--model">{{ modelName }}</span>
            </div>
            <div class="token-row">
              <span class="token-row__label">本月推演次数</span>
              <span class="token-row__value">{{ monthEvents }} 次</span>
            </div>

            <div class="token-modal__estimate">
              <span class="token-modal__estimate-icon">⚠</span>
              <p class="token-modal__estimate-text">
                以上为预估量。若 API 返回精确 token 数则取精确值，否则按字符数估算（约 1.5 字符/token）。
              </p>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useGameStore } from '../store/gameStore'
import { configManager } from '../engine/ConfigManager'

const props = defineProps<{
  visible: boolean
}>()

defineEmits<{
  close: []
}>()

const store = useGameStore()

const totalTokens = computed(() => store.totalTokensUsed)
const monthTokens = computed(() => store.tokensThisMonth)

const modelName = computed(() => {
  const config = configManager.loadConfig()
  return config?.modelName || '未配置'
})

const monthEvents = computed(() => {
  if (!store.worldState) return 0
  const currentMonth = store.worldState.currentMonth
  return store.events.filter(e => e.month === currentMonth).length
})

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}
</script>

<style scoped>
.token-modal-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.75);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
}

.token-modal {
  background: linear-gradient(180deg, #1a1510 0%, #221c14 50%, #1a1510 100%);
  border: 1px solid #c9b89622;
  border-top: 2px solid #3498db44;
  padding: 0;
  max-width: 380px;
  width: 90%;
  box-shadow:
    0 8px 48px rgba(0, 0, 0, 0.7),
    inset 0 0 25px rgba(0, 0, 0, 0.15);
  overflow: hidden;
  position: relative;
}

.token-modal::after {
  content: '';
  position: absolute;
  inset: 6px;
  border: 1px solid #c9b89608;
  pointer-events: none;
}

.token-modal__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid #c9b89612;
}

.token-modal__title {
  font-size: 1rem;
  color: #3498db;
  margin: 0;
  letter-spacing: 0.08em;
  font-family: 'Ma Shan Zheng', serif;
}

.token-modal__close {
  background: none;
  border: none;
  color: var(--text-faint, #5a5248);
  font-size: 0.9rem;
  cursor: pointer;
  padding: 4px 8px;
  transition: color 0.15s;
}

.token-modal__close:hover {
  color: var(--cinnabar, #c0392b);
}

.token-modal__body {
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.token-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem 0.75rem;
  background-color: #0a0a0f;
  border-left: 2px solid #c9b89611;
}

.token-row__label {
  font-size: 0.85rem;
  color: var(--text-muted, #8a7e6a);
}

.token-row__value {
  font-size: 0.9rem;
  color: var(--text-primary, #e8dcc8);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.token-row__value--model {
  color: #3498db;
  font-weight: 400;
  font-size: 0.82rem;
}

.token-modal__estimate {
  display: flex;
  gap: 0.5rem;
  align-items: flex-start;
  margin-top: 0.25rem;
  padding: 0.65rem 0.75rem;
  background-color: #c0392b08;
  border: 1px solid #c0392b22;
}

.token-modal__estimate-icon {
  font-size: 0.85rem;
  color: var(--cinnabar, #c0392b);
  flex-shrink: 0;
  margin-top: 1px;
}

.token-modal__estimate-text {
  font-size: 0.78rem;
  color: var(--text-muted, #8a7e6a);
  line-height: 1.6;
  margin: 0;
}

/* Fade transition */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
