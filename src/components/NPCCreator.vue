<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="visible" class="npc-creator-overlay" @click.self="handleCancel">
        <div class="npc-creator">
          <div class="npc-creator__header">
            <h3 class="npc-creator__title">招募新人</h3>
            <button class="npc-creator__close" @click="handleCancel" aria-label="关闭" v-tooltip="'取消招募'">✕</button>
          </div>

          <div class="npc-creator__body">
            <div class="form-group">
              <label class="form-label">姓名（必填）</label>
              <input
                v-model="form.name"
                class="form-input"
                placeholder="如：令狐冲"
                maxlength="10"
              />
            </div>

            <div class="form-group">
              <label class="form-label">所属门派</label>
              <select v-model="form.factionId" class="form-input">
                <option :value="null">散修</option>
                <option v-for="f in factionOptions" :key="f.id" :value="f.id">{{ f.name }}</option>
              </select>
            </div>

            <div class="form-group form-group--row">
              <div class="form-group form-group--half">
                <label class="form-label">武功等级（1-10）</label>
                <input
                  v-model.number="form.martialLevel"
                  type="number"
                  class="form-input"
                  min="1"
                  max="10"
                />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">性格特征</label>
              <div class="form-row">
                <input v-model="form.trait1" class="form-input form-input--half" placeholder="特征一" maxlength="8" />
                <input v-model="form.trait2" class="form-input form-input--half" placeholder="特征二" maxlength="8" />
              </div>
              <input v-model="form.trait3" class="form-input" placeholder="特征三（选填）" maxlength="8" style="margin-top: 6px;" />
            </div>

            <div class="form-group">
              <label class="form-label">当前目标</label>
              <input
                v-model="form.goal"
                class="form-input"
                placeholder="如：闯荡江湖"
                maxlength="20"
              />
            </div>
          </div>

          <div class="npc-creator__footer">
            <button class="npc-creator__btn npc-creator__btn--cancel" @click="handleCancel" v-tooltip="'放弃招募'">
              罢了
            </button>
            <button
              class="npc-creator__btn npc-creator__btn--submit"
              :disabled="!form.name.trim()"
              @click="handleCreate"
              v-tooltip="'招募此人物入江湖'"
            >
              招募
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useGameStore } from '../store/gameStore'
import type { NPC } from '../types'

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  'close': []
}>()

const store = useGameStore()

const form = ref({
  name: '',
  factionId: null as string | null,
  martialLevel: 5,
  trait1: '',
  trait2: '',
  trait3: '',
  goal: '',
})

const factionOptions = computed(() => {
  if (!store.worldState) return []
  return Object.values(store.worldState.factions).filter(f => f.status !== 'dissolved')
})

function handleCancel(): void {
  emit('close')
}

function handleCreate(): void {
  if (!form.value.name.trim() || !store.worldState) return

  const id = `npc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  const npc: NPC = {
    id,
    name: form.value.name.trim(),
    factionId: form.value.factionId,
    martialLevel: Math.max(1, Math.min(10, form.value.martialLevel)),
    traits: [form.value.trait1 || '无名小卒', form.value.trait2 || '默默无闻', form.value.trait3 || '江湖新人'],
    innerState: {
      goal: form.value.goal || '闯荡江湖',
      emotion: '平静',
      attitudes: {},
    },
    relationships: {},
    status: 'alive',
    diedMonth: null,
    eventHistory: [],
  }

  store.addNPC(npc)
  form.value = { name: '', factionId: null, martialLevel: 5, trait1: '', trait2: '', trait3: '', goal: '' }
  emit('close')
}
</script>

<style scoped>
.npc-creator-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(10, 10, 20, 0.78);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1500;
  padding: 20px;
}

.npc-creator {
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
  max-height: 85vh;
}

.npc-creator::after {
  content: '';
  position: absolute;
  inset: 5px;
  border: 1px solid #c9b89608;
  pointer-events: none;
}

.npc-creator__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 12px;
  border-bottom: 1px solid #c9b89612;
  flex-shrink: 0;
}

.npc-creator__title {
  font-size: 1.05rem;
  margin: 0;
  letter-spacing: 0.08em;
  color: var(--cinnabar, #c0392b);
  font-family: 'Ma Shan Zheng', serif;
}

.npc-creator__close {
  background: none;
  border: none;
  color: var(--text-faint, #5a5248);
  font-size: 1rem;
  cursor: pointer;
  padding: 4px 8px;
  transition: color 0.15s;
  font-family: inherit;
}

.npc-creator__close:hover {
  color: var(--cinnabar, #c0392b);
}

.npc-creator__body {
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
  flex: 1;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.form-group--row {
  flex-direction: row;
  gap: 8px;
}

.form-group--half {
  flex: 1;
}

.form-row {
  display: flex;
  gap: 6px;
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

.form-input--half {
  flex: 1;
}

.npc-creator__footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 20px;
  border-top: 1px solid #c9b89612;
  flex-shrink: 0;
}

.npc-creator__btn {
  border: none;
  cursor: pointer;
  font-size: 0.85rem;
  padding: 6px 16px;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.06em;
  transition: all 0.2s;
}

.npc-creator__btn--cancel {
  background: transparent;
  border: 1px solid #c9b89633;
  color: var(--text-secondary, #c9b896);
}

.npc-creator__btn--cancel:hover {
  border-color: #c9b89655;
}

.npc-creator__btn--submit {
  background: transparent;
  border: 2px solid var(--cinnabar, #c0392b);
  color: var(--cinnabar, #c0392b);
  position: relative;
}

.npc-creator__btn--submit::after {
  content: '';
  position: absolute;
  inset: -3px;
  border: 1px solid #c0392b22;
  pointer-events: none;
}

.npc-creator__btn--submit:hover:not(:disabled) {
  background-color: #c0392b15;
}

.npc-creator__btn--submit:disabled {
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
