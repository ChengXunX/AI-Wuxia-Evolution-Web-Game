<template>
  <div
    class="avatar"
    :class="[`avatar--${size}`, `avatar--${type}`, { 'avatar--deceased': status === 'deceased' }]"
    :style="avatarStyle"
  >
    <svg :viewBox="`0 0 ${viewBox} ${viewBox}`" class="avatar__svg">
      <defs>
        <!-- Glow filter for high martial level -->
        <filter v-if="martialLevel >= 5" :id="`glow-${uid}`" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
        <!-- Gold glow for level 9-10 -->
        <filter v-if="martialLevel >= 9" :id="`gold-glow-${uid}`" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feFlood flood-color="#f1c40f" flood-opacity="0.6" result="gold" />
          <feComposite in="gold" in2="blur" operator="in" result="goldBlur" />
          <feComposite in="SourceGraphic" in2="goldBlur" operator="over" />
        </filter>
      </defs>

      <!-- Background shape -->
      <circle
        v-if="type === 'npc'"
        :cx="viewBox / 2"
        :cy="viewBox / 2"
        :r="viewBox / 2 - 1"
        :fill="bgColor"
      />
      <rect
        v-else
        x="1" y="1"
        :width="viewBox - 2" :height="viewBox - 2"
        rx="4" :fill="bgColor"
      />

      <!-- Decorative pattern layer (deterministic from name) -->
      <g v-if="type === 'npc'" :opacity="0.15" class="avatar__pattern">
        <!-- Pattern 0: concentric rings -->
        <template v-if="patternIndex === 0">
          <circle :cx="viewBox/2" :cy="viewBox/2" :r="viewBox*0.35" fill="none" stroke="#f5e6c8" stroke-width="0.5" />
          <circle :cx="viewBox/2" :cy="viewBox/2" :r="viewBox*0.22" fill="none" stroke="#f5e6c8" stroke-width="0.5" />
        </template>
        <!-- Pattern 1: cross -->
        <template v-else-if="patternIndex === 1">
          <line :x1="viewBox*0.2" :y1="viewBox/2" :x2="viewBox*0.8" :y2="viewBox/2" stroke="#f5e6c8" stroke-width="0.6" />
          <line :x1="viewBox/2" :y1="viewBox*0.2" :x2="viewBox/2" :y2="viewBox*0.8" stroke="#f5e6c8" stroke-width="0.6" />
        </template>
        <!-- Pattern 2: diamond -->
        <template v-else-if="patternIndex === 2">
          <polygon
            :points="`${viewBox/2},${viewBox*0.15} ${viewBox*0.85},${viewBox/2} ${viewBox/2},${viewBox*0.85} ${viewBox*0.15},${viewBox/2}`"
            fill="none" stroke="#f5e6c8" stroke-width="0.5"
          />
        </template>
        <!-- Pattern 3: dots ring -->
        <template v-else>
          <circle v-for="i in 6" :key="i"
            :cx="viewBox/2 + viewBox*0.28 * Math.cos((i * Math.PI) / 3)"
            :cy="viewBox/2 + viewBox*0.28 * Math.sin((i * Math.PI) / 3)"
            :r="viewBox * 0.03"
            fill="#f5e6c8"
          />
        </template>
      </g>

      <!-- Outer border -->
      <circle
        v-if="type === 'npc'"
        :cx="viewBox / 2"
        :cy="viewBox / 2"
        :r="viewBox / 2 - 1"
        fill="none"
        :stroke="borderColor"
        :stroke-width="borderWidth"
        :filter="martialLevel >= 5 ? `url(#glow-${uid})` : undefined"
      />

      <!-- Level 7-8: double border -->
      <circle
        v-if="type === 'npc' && martialLevel >= 7 && martialLevel < 9"
        :cx="viewBox / 2"
        :cy="viewBox / 2"
        :r="viewBox / 2 - 4"
        fill="none"
        :stroke="borderColor"
        stroke-width="0.6"
        opacity="0.5"
      />

      <!-- Level 9-10: gold outer ring -->
      <circle
        v-if="type === 'npc' && martialLevel >= 9"
        :cx="viewBox / 2"
        :cy="viewBox / 2"
        :r="viewBox / 2 + 1"
        fill="none"
        stroke="#f1c40f"
        stroke-width="1"
        opacity="0.7"
        :filter="`url(#gold-glow-${uid})`"
      >
        <animate
          v-if="martialLevel >= 10"
          attributeName="opacity"
          values="0.4;0.8;0.4"
          dur="3s"
          repeatCount="indefinite"
        />
      </circle>

      <!-- Character text -->
      <text
        :x="viewBox / 2"
        :y="viewBox / 2"
        text-anchor="middle"
        dominant-baseline="central"
        class="avatar__text"
        :style="{ fontSize: textFontSize + 'px', fill: textColor }"
      >
        {{ displayText }}
      </text>

      <!-- Deceased overlay: small cross -->
      <g v-if="status === 'deceased'" class="avatar__deceased-mark">
        <line
          :x1="viewBox * 0.7" :y1="viewBox * 0.65"
          :x2="viewBox * 0.85" :y2="viewBox * 0.8"
          stroke="#e74c3c" stroke-width="1.5" stroke-linecap="round"
        />
        <line
          :x1="viewBox * 0.85" :y1="viewBox * 0.65"
          :x2="viewBox * 0.7" :y2="viewBox * 0.8"
          stroke="#e74c3c" stroke-width="1.5" stroke-linecap="round"
        />
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  name: string
  type?: 'npc' | 'faction'
  size?: 'sm' | 'md' | 'lg' | 'xl'
  factionId?: string | null
  factionName?: string
  martialLevel?: number
  status?: 'alive' | 'deceased'
}>()

const SIZE_MAP = { sm: 32, md: 48, lg: 64, xl: 96 }
const VIEWBOX_MAP = { sm: 32, md: 48, lg: 64, xl: 96 }
const TEXT_SIZE_MAP = { sm: 12, md: 18, lg: 24, xl: 36 }

const FACTION_COLORS: Record<string, string> = {
  shaolin: '#e67e22',
  wudang: '#3498db',
  emei: '#9b59b6',
  gaibang: '#27ae60',
  mingjiao: '#e74c3c',
}

function hashString(str: string): number {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i)
    hash = hash & hash
  }
  return Math.abs(hash)
}

/** Unique ID for SVG filters */
const uid = computed(() => hashString(props.name).toString(36))

const size = computed(() => props.size ?? 'md')
const type = computed(() => props.type ?? 'npc')
const viewBox = computed(() => VIEWBOX_MAP[size.value])
const textFontSize = computed(() => TEXT_SIZE_MAP[size.value])
const martialLevel = computed(() => props.martialLevel ?? 1)
const status = computed(() => props.status ?? 'alive')

const displayText = computed(() => {
  if (!props.name) return '?'
  return props.name.charAt(0)
})

const bgColor = computed(() => {
  const hash = hashString(props.name)
  const hue = hash % 360
  const saturation = 45 + (hash % 20)
  const lightness = 25 + (hash % 15)
  return `hsl(${hue}, ${saturation}%, ${lightness}%)`
})

/** Pattern index: 0-3, deterministic from name */
const patternIndex = computed(() => hashString(props.name + '_pattern') % 4)

/** Border color: use preset if known faction, else hash-based */
const borderColor = computed(() => {
  if (props.factionId && FACTION_COLORS[props.factionId]) {
    return FACTION_COLORS[props.factionId]
  }
  // Hash from faction name or 'wanderer' for consistent color
  const source = props.factionName ?? props.factionId ?? 'wanderer'
  const hash = hashString(source)
  const hue = hash % 360
  return `hsl(${hue}, 65%, 55%)`
})

const borderWidth = computed(() => {
  const level = martialLevel.value
  if (level >= 9) return 3
  if (level >= 7) return 2.5
  if (level >= 5) return 2
  return 1.5
})

const textColor = computed(() => '#f5e6c8')

const avatarStyle = computed(() => ({
  width: SIZE_MAP[size.value] + 'px',
  height: SIZE_MAP[size.value] + 'px',
}))
</script>

<style scoped>
.avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.avatar__svg {
  width: 100%;
  height: 100%;
}

.avatar__text {
  font-family: 'SimSun', 'STSong', serif;
  font-weight: 600;
  pointer-events: none;
}

.avatar--npc {
  border-radius: 50%;
}

.avatar--faction {
  border-radius: 4px;
}

.avatar--deceased {
  filter: saturate(0.3) brightness(0.8);
}

.avatar__deceased-mark {
  pointer-events: none;
}

/* ── Size classes ─────────────────────────────────────────────────────────── */

.avatar--sm { width: 32px; height: 32px; }
.avatar--md { width: 48px; height: 48px; }
.avatar--lg { width: 64px; height: 64px; }
.avatar--xl { width: 96px; height: 96px; }
</style>
