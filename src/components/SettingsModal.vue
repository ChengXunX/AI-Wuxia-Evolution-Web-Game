<template>
  <!-- Backdrop -->
  <Teleport to="body">
    <div v-if="modelValue" class="settings-modal-backdrop" @click.self="handleClose">
      <div class="settings-modal" role="dialog" aria-modal="true" aria-label="设置">
        <!-- Header -->
        <div class="settings-modal__header">
          <h2 class="settings-modal__title">设置</h2>
          <button class="settings-modal__close" aria-label="关闭设置" v-tooltip="'关闭设置面板'" @click="handleClose">
            ✕
          </button>
        </div>

        <!-- Body: ConfigWizard in edit mode -->
        <div class="settings-modal__body">
          <ConfigWizard @configured="handleConfigured" />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import ConfigWizard from './ConfigWizard.vue'

// ─── Props & Emits ───────────────────────────────────────────────────────────

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  save: []
}>()

// ─── Handlers ────────────────────────────────────────────────────────────────

function handleClose() {
  emit('update:modelValue', false)
}

function handleConfigured() {
  emit('save')
  handleClose()
}
</script>

<style scoped>
.settings-modal-backdrop {
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.settings-modal {
  background-color: #1a1a2e;
  border: 1px solid #f5e6c822;
  border-radius: 8px;
  width: 100%;
  max-width: 560px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 8px 48px rgba(0, 0, 0, 0.8);
}

.settings-modal__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.25rem 1.5rem 0;
}

.settings-modal__title {
  font-size: 1.25rem;
  color: #c0392b;
  letter-spacing: 0.08em;
  margin: 0;
}

.settings-modal__close {
  background: transparent;
  border: none;
  color: #f5e6c888;
  cursor: pointer;
  font-size: 1rem;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  transition: color 0.15s;
}

.settings-modal__close:hover {
  color: #f5e6c8;
}

.settings-modal__body {
  /* ConfigWizard has its own padding/layout; we just contain it */
  padding: 0;
}

/* Override ConfigWizard's full-screen centering inside the modal */
.settings-modal__body :deep(.config-wizard) {
  min-height: unset;
  padding: 1rem 1.5rem 1.5rem;
  background-color: transparent;
}

.settings-modal__body :deep(.wizard-card) {
  max-width: 100%;
  box-shadow: none;
  border: none;
  background-color: transparent;
  padding: 0;
}
</style>
