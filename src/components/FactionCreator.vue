<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="visible" class="faction-creator-overlay" @click.self="handleCancel">
        <div class="faction-creator">
          <div class="faction-creator__header">
            <h3 class="faction-creator__title">开宗立派</h3>
            <button class="faction-creator__close" @click="handleCancel" aria-label="关闭" v-tooltip="'取消创建'">✕</button>
          </div>

          <div class="faction-creator__body">
            <div class="form-group">
              <label class="form-label">门派名称（必填）</label>
              <input
                v-model="form.name"
                class="form-input"
                placeholder="如：逍遥派"
                maxlength="10"
              />
            </div>

            <div class="form-group">
              <label class="form-label">门派理念</label>
              <input
                v-model="form.philosophy"
                class="form-input"
                placeholder="如：逍遥自在，不拘礼法"
                maxlength="30"
              />
            </div>

            <div class="form-group">
              <label class="form-label">所在地区</label>
              <input
                v-model="form.region"
                class="form-input"
                placeholder="如：大理"
                maxlength="20"
              />
            </div>

            <div class="form-group">
              <label class="form-label">初始声望（0-100）</label>
              <input
                v-model.number="form.prestige"
                type="number"
                class="form-input form-input--small"
                min="0"
                max="100"
              />
            </div>
          </div>

          <div class="faction-creator__footer">
            <button class="faction-creator__btn faction-creator__btn--cancel" @click="handleCancel" v-tooltip="'放弃创建门派'">
              罢了
            </button>
            <button
              class="faction-creator__btn faction-creator__btn--submit"
              :disabled="!form.name.trim()"
              @click="handleCreate"
              v-tooltip="'开宗立派，创建门派'"
            >
              立派
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useGameStore } from '../store/gameStore'
import type { Faction } from '../types'

// ─── Props & Emits ───────────────────────────────────────────────────────────

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  'close': []
}>()

// ─── Store ───────────────────────────────────────────────────────────────────

const store = useGameStore()

// ─── Form state ──────────────────────────────────────────────────────────────

const form = ref({
  name: '',
  philosophy: '',
  region: '',
  prestige: 50,
})

// ─── Handlers ────────────────────────────────────────────────────────────────

function handleCancel(): void {
  emit('close')
}

function handleCreate(): void {
  if (!form.value.name.trim() || !store.worldState) return

  const id = `faction_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  const faction: Faction = {
    id,
    name: form.value.name.trim(),
    philosophy: form.value.philosophy.trim() || '无门无派，自成一家',
    region: form.value.region.trim() || '江湖',
    prestige: Math.max(0, Math.min(100, form.value.prestige)),
    status: 'normal',
    memberIds: [],
    leaderNpcId: null,
    foundedMonth: store.worldState.currentMonth,
    dissolvedMonth: null,
  }

  store.addFaction(faction)
  form.value = { name: '', philosophy: '', region: '', prestige: 50 }
  emit('close')
}
</script>

<style scoped>
.faction-creator-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(10, 10, 20, 0.78);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1500;
  padding: 20px;
}

.faction-creator {
  background: linear-gradient(180deg, #1a1510 0%, #221c14 50%, #1a1510 100%);
  border: 1px solid #c0392b22;
  border-top: 2px solid #c0392b44;
  width: 100%;
  max-width: 420px;
  display: flex;
  flex-direction: column;
  box-shadow:
    0 8px 48px rgba(0, 0, 0, 0.7),
    inset 0 0 25px rgba(0, 0, 0, 0.15);
  font-family: 'Noto Serif SC', 'SimSun', serif;
  color: var(--text-primary, #e8dcc8);
  position: relative;
}

.faction-creator::after {
  content: '';
  position: absolute;
  inset: 5px;
  border: 1px solid #c9b89608;
  pointer-events: none;
}

.faction-creator__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 12px;
  border-bottom: 1px solid #c9b89612;
}

.faction-creator__title {
  font-size: 1.05rem;
  margin: 0;
  letter-spacing: 0.08em;
  color: var(--cinnabar, #c0392b);
  font-family: 'Ma Shan Zheng', serif;
}

.faction-creator__close {
  background: none;
  border: none;
  color: var(--text-faint, #5a5248);
  font-size: 1rem;
  cursor: pointer;
  padding: 4px 8px;
  transition: color 0.15s;
  font-family: inherit;
}

.faction-creator__close:hover {
  color: var(--cinnabar, #c0392b);
}

.faction-creator__body {
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.form-label {
  font-size: 0.75rem;
  color: var(--text-muted, #8a7e6a);
  letter-spacing: 0.04em;
}

.form-input {
  width: 100%;
  background-color: #0a0a0f;
  border: 1px solid #c9b89622;
  color: var(--text-primary, #e8dcc8);
  font-size: 0.85rem;
  padding: 6px 10px;
  outline: none;
  font-family: 'Noto Serif SC', serif;
  box-sizing: border-box;
  transition: border-color 0.15s;
}

.form-input::placeholder {
  color: var(--text-faint, #5a5248);
}

.form-input:focus {
  border-color: var(--cinnabar, #c0392b);
}

.form-input--small {
  width: 80px;
  text-align: center;
}

.faction-creator__footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 20px;
  border-top: 1px solid #c9b89612;
}

.faction-creator__btn {
  border: none;
  cursor: pointer;
  font-size: 0.85rem;
  padding: 6px 16px;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.06em;
  transition: all 0.2s;
}

.faction-creator__btn--cancel {
  background: transparent;
  border: 1px solid #c9b89633;
  color: var(--text-secondary, #c9b896);
}

.faction-creator__btn--cancel:hover {
  border-color: #c9b89655;
}

.faction-creator__btn--submit {
  background: transparent;
  border: 2px solid var(--cinnabar, #c0392b);
  color: var(--cinnabar, #c0392b);
  position: relative;
}

.faction-creator__btn--submit::after {
  content: '';
  position: absolute;
  inset: -3px;
  border: 1px solid #c0392b22;
  pointer-events: none;
}

.faction-creator__btn--submit:hover:not(:disabled) {
  background-color: #c0392b15;
}

.faction-creator__btn--submit:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
