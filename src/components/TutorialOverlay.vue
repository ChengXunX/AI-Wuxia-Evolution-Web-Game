<template>
  <div v-if="visible" class="tutorial-overlay" @keydown="handleKeydown" tabindex="0" ref="rootEl">
    <!-- 遮罩层 -->
    <div class="tutorial-mask" />

    <!-- 高亮区域 -->
    <div
      v-if="currentStep.highlight"
      class="tutorial-highlight"
      :style="highlightStyle"
    />

    <!-- 教程内容卡片 -->
    <div class="tutorial-card" :style="cardPosition" @click.stop>
      <!-- 进度条 -->
      <div class="tutorial-progress">
        <div class="tutorial-progress__bar">
          <div
            class="tutorial-progress__fill"
            :style="{ width: ((currentStepIndex + 1) / steps.length * 100) + '%' }"
          />
        </div>
        <span class="tutorial-progress__text">{{ currentStepIndex + 1 }} / {{ steps.length }}</span>
      </div>

      <!-- 图标 -->
      <div class="tutorial-card__icon" v-html="currentStep.icon" />

      <h3 class="tutorial-card__title">{{ currentStep.title }}</h3>
      <p class="tutorial-card__desc">{{ currentStep.description }}</p>

      <div class="tutorial-card__actions">
        <button
          v-if="currentStepIndex > 0"
          class="tutorial-btn tutorial-btn--secondary"
          @click="prevStep"
        >
          上一步
        </button>
        <button
          class="tutorial-btn tutorial-btn--skip"
          @click="skipTutorial"
        >
          跳过引导
        </button>
        <button
          class="tutorial-btn tutorial-btn--primary"
          @click="nextStep"
        >
          {{ currentStepIndex === steps.length - 1 ? '踏入江湖' : '下一步' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'

// ─── Emits ───────────────────────────────────────────────────────────────────

const emit = defineEmits<{
  complete: []
}>()

// ─── Props ───────────────────────────────────────────────────────────────────

const props = defineProps<{
  visible: boolean
}>()

// ─── Tutorial steps ──────────────────────────────────────────────────────────

interface TutorialStep {
  title: string
  description: string
  highlight: string
  position: 'center' | 'above' | 'below' | 'left' | 'right'
  icon: string
}

const steps: TutorialStep[] = [
  {
    title: '江湖初启',
    description: '欢迎来到 AI 武侠世界！\n\n门派林立、英雄辈出、恩怨交织——江湖在时间中自行演变。你是旁观者，亦可暗中布局，改写命运。',
    highlight: '',
    position: 'center',
    icon: '<svg viewBox="0 0 48 48" width="48" height="48"><circle cx="24" cy="24" r="22" fill="none" stroke="#c0392b" stroke-width="2"/><text x="24" y="30" text-anchor="middle" fill="#c0392b" font-size="20">⚔</text></svg>',
  },
  {
    title: '天机运转',
    description: '顶部控制时光：「缓 / 常 / 疾」调流速，「止戈」暂停，「气」查看内力消耗。\n\n底部时间轴可拖拽回溯历史。风云录默认显示最新月份事件。',
    highlight: '.top-bar__controls',
    position: 'below',
    icon: '<svg viewBox="0 0 48 48" width="48" height="48"><circle cx="24" cy="24" r="20" fill="none" stroke="#3498db" stroke-width="2"/><line x1="24" y1="10" x2="24" y2="24" stroke="#3498db" stroke-width="2" stroke-linecap="round"/><line x1="24" y1="24" x2="32" y2="28" stroke="#3498db" stroke-width="2" stroke-linecap="round"/></svg>',
  },
  {
    title: '江湖舆图',
    description: '地图展示门派分布，节点大小反映声望。\n\n点击节点查看详情：掌门、成员、近期风云。',
    highlight: '.game-layout__map',
    position: 'center',
    icon: '<svg viewBox="0 0 48 48" width="48" height="48"><rect x="4" y="4" width="40" height="40" rx="4" fill="none" stroke="#27ae60" stroke-width="2"/><circle cx="16" cy="18" r="4" fill="#27ae60" opacity="0.6"/><circle cx="32" cy="28" r="5" fill="#27ae60" opacity="0.6"/><circle cx="24" cy="14" r="3" fill="#27ae60" opacity="0.4"/></svg>',
  },
  {
    title: '天下英豪',
    description: '右侧面板：英雄录查看人物，风云录追踪事件，暗中布局干预江湖。\n\n面板可拖拽浮动、缩放大小。菜单 (☰) 控制显隐。\n\n点击「+」招募新人，「宗」开宗立派。',
    highlight: '.game-layout__sidebar',
    position: 'left',
    icon: '<svg viewBox="0 0 48 48" width="48" height="48"><circle cx="24" cy="16" r="8" fill="none" stroke="#c0392b" stroke-width="2"/><path d="M12 40 Q12 28 24 28 Q36 28 36 40" fill="none" stroke="#c0392b" stroke-width="2"/></svg>',
  },
]

// ─── State ───────────────────────────────────────────────────────────────────

const currentStepIndex = ref(0)
const currentStep = computed(() => steps[currentStepIndex.value])
const rootEl = ref<HTMLElement | null>(null)

// ─── Highlight position ──────────────────────────────────────────────────────

const highlightRect = ref({ top: 0, left: 0, width: 0, height: 0 })

const highlightStyle = computed(() => {
  if (!currentStep.value.highlight) {
    return { display: 'none' }
  }
  return {
    top: `${highlightRect.value.top}px`,
    left: `${highlightRect.value.left}px`,
    width: `${highlightRect.value.width}px`,
    height: `${highlightRect.value.height}px`,
  }
})

const cardPosition = computed(() => {
  if (currentStep.value.position === 'center' || !currentStep.value.highlight) {
    return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }
  }

  const r = highlightRect.value
  const gap = 16
  const vw = window.innerWidth
  const vh = window.innerHeight
  const cardMaxW = 440
  const cardMaxH = 500 // approximate max height

  switch (currentStep.value.position) {
    case 'below': {
      let top = r.top + r.height + gap
      // If card would go below viewport, place above instead
      if (top + cardMaxH > vh - 8) {
        top = r.top - gap - cardMaxH
      }
      if (top < 8) top = 8
      return { position: 'fixed', top: `${top}px`, left: '50%', transform: 'translateX(-50%)' }
    }
    case 'above': {
      let top = r.top - gap - cardMaxH
      if (top < 8) top = r.top + r.height + gap
      return { position: 'fixed', top: `${top}px`, left: '50%', transform: 'translateX(-50%)' }
    }
    case 'right': {
      let top = r.top
      if (top + cardMaxH > vh - 8) top = vh - cardMaxH - 8
      if (top < 8) top = 8
      let left = r.left + r.width + gap
      if (left + cardMaxW > vw - 8) {
        // Not enough room on right, place on left
        left = r.left - gap - cardMaxW
      }
      if (left < 8) left = 8
      return { position: 'fixed', top: `${top}px`, left: `${left}px` }
    }
    case 'left': {
      let top = r.top
      if (top + cardMaxH > vh - 8) top = vh - cardMaxH - 8
      if (top < 8) top = 8
      let left = r.left - gap - cardMaxW
      if (left < 8) {
        // Not enough room on left, place on right
        left = r.left + r.width + gap
      }
      if (left + cardMaxW > vw - 8) left = vw - cardMaxW - 8
      return { position: 'fixed', top: `${top}px`, left: `${left}px` }
    }
    default:
      return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }
  }
})

// ─── Methods ─────────────────────────────────────────────────────────────────

function updateHighlight() {
  if (!currentStep.value.highlight) return
  const el = document.querySelector(currentStep.value.highlight)
  if (el) {
    const rect = el.getBoundingClientRect()
    highlightRect.value = {
      top: rect.top - 4,
      left: rect.left - 4,
      width: rect.width + 8,
      height: rect.height + 8,
    }
  }
}

function nextStep() {
  if (currentStepIndex.value < steps.length - 1) {
    currentStepIndex.value++
    nextTick(updateHighlight)
  } else {
    completeTutorial()
  }
}

function prevStep() {
  if (currentStepIndex.value > 0) {
    currentStepIndex.value--
    nextTick(updateHighlight)
  }
}

function skipTutorial() {
  completeTutorial()
}

function completeTutorial() {
  localStorage.setItem('wuxia_tutorial_done', 'true')
  emit('complete')
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    nextStep()
  } else if (e.key === 'Escape') {
    skipTutorial()
  }
}

// ─── Lifecycle ───────────────────────────────────────────────────────────────

onMounted(() => {
  nextTick(() => {
    updateHighlight()
    rootEl.value?.focus()
  })
  window.addEventListener('resize', updateHighlight)
})

onUnmounted(() => {
  window.removeEventListener('resize', updateHighlight)
})
</script>

<style scoped>
.tutorial-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  pointer-events: auto;
  outline: none;
}

.tutorial-mask {
  position: absolute;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.78);
}

.tutorial-highlight {
  position: absolute;
  border: 2px solid #c0392b;
  border-radius: 8px;
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.75);
  pointer-events: none;
  transition: all 0.35s ease;
  z-index: 1;
}

/* ── Card ─────────────────────────────────────────────────────────────────── */

.tutorial-card {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: linear-gradient(180deg, #1a1510 0%, #221c14 50%, #1a1510 100%);
  border: 1px solid #c0392b22;
  border-top: 2px solid #c0392b44;
  padding: 2rem 2.5rem;
  max-width: 440px;
  width: 90%;
  box-shadow:
    0 8px 48px rgba(0, 0, 0, 0.8),
    inset 0 0 30px rgba(0, 0, 0, 0.2);
  z-index: 2;
}

.tutorial-card::after {
  content: '';
  position: absolute;
  inset: 6px;
  border: 1px solid #c9b89608;
  pointer-events: none;
}

/* ── Progress bar ─────────────────────────────────────────────────────────── */

.tutorial-progress {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 1.25rem;
}

.tutorial-progress__bar {
  flex: 1;
  height: 3px;
  background-color: #f5e6c822;
  border-radius: 2px;
  overflow: hidden;
}

.tutorial-progress__fill {
  height: 100%;
  background: linear-gradient(90deg, var(--cinnabar, #c0392b), #c9b89644);
  transition: width 0.3s ease;
}

.tutorial-progress__text {
  font-size: 0.7rem;
  color: var(--text-muted, #8a7e6a);
  white-space: nowrap;
  letter-spacing: 0.05em;
}

/* ── Icon ─────────────────────────────────────────────────────────────────── */

.tutorial-card__icon {
  display: flex;
  justify-content: center;
  margin-bottom: 1rem;
}

.tutorial-card__icon :deep(svg) {
  display: block;
}

/* ── Text ─────────────────────────────────────────────────────────────────── */

.tutorial-card__title {
  font-size: 1.5rem;
  color: var(--text-primary, #e8dcc8);
  margin: 0 0 1rem;
  letter-spacing: 0.12em;
  font-family: 'Ma Shan Zheng', serif;
  text-shadow: 0 0 12px rgba(200, 180, 150, 0.1);
  text-align: center;
}

.tutorial-card__desc {
  font-size: 0.88rem;
  color: var(--text-secondary, #c9b896);
  line-height: 1.9;
  margin: 0 0 1.5rem;
  white-space: pre-line;
}

/* ── Actions ──────────────────────────────────────────────────────────────── */

.tutorial-card__actions {
  display: flex;
  gap: 0.6rem;
  justify-content: flex-end;
}

.tutorial-btn {
  border: none;
  cursor: pointer;
  font-size: 0.85rem;
  padding: 0.55rem 1.2rem;
  transition: all 0.2s ease;
  font-family: 'Ma Shan Zheng', serif;
  letter-spacing: 0.08em;
}

.tutorial-btn--primary {
  background: transparent;
  border: 2px solid var(--cinnabar, #c0392b);
  color: var(--cinnabar, #c0392b);
  position: relative;
}

.tutorial-btn--primary::after {
  content: '';
  position: absolute;
  inset: -4px;
  border: 1px solid #c0392b22;
  pointer-events: none;
}

.tutorial-btn--primary:hover {
  background-color: #c0392b15;
  box-shadow: 0 0 12px rgba(192, 57, 43, 0.15);
}

.tutorial-btn--secondary {
  background: transparent;
  border: 1px solid #c9b89633;
  color: var(--text-secondary, #c9b896);
}

.tutorial-btn--secondary:hover {
  border-color: #c9b89655;
}

.tutorial-btn--skip {
  background-color: transparent;
  color: var(--text-faint, #5a5248);
  border: 1px solid transparent;
}

.tutorial-btn--skip:hover {
  color: var(--text-muted, #8a7e6a);
  border-color: #c9b89622;
}
</style>
