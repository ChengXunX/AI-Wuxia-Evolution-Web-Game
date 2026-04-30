<template>
  <RouterView />
</template>

<script setup lang="ts">
import { RouterView } from 'vue-router'
</script>

<style>
/* ── CSS Variables: 水墨国风色板 ─────────────────────────────────────────── */
:root {
  /* 墨色层次 */
  --ink-jiao: #0a0a0f;
  --ink-nong: #12100c;
  --ink-zhong: #1a1510;
  --ink-dan: #2a2218;
  --ink-qing: #3a3228;

  /* 纸色 */
  --paper-dark: #1a1510;
  --paper-mid: #2a2218;
  --paper-light: #e8dcc8;
  --paper-aged: #c9b896;

  /* 朱砂 */
  --cinnabar: #c0392b;
  --cinnabar-deep: #a93226;
  --cinnabar-bright: #e74c3c;
  --cinnabar-glow: #c0392b44;

  /* 玉石 */
  --jade: #27ae60;
  --jade-dark: #1a8a4a;

  /* 金箔 */
  --gold: #d4a017;
  --gold-muted: #c9a84c;

  /* 花青 */
  --indigo: #2c3e50;
  --indigo-light: #34495e;

  /* 文字 */
  --text-primary: #e8dcc8;
  --text-secondary: #c9b896;
  --text-muted: #8a7e6a;
  --text-faint: #5a5248;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

::selection {
  background-color: #c0392b66;
  color: #f5e6c8;
}

body {
  background-color: var(--ink-jiao);
  color: var(--text-primary);
  font-family: 'Noto Serif SC', 'SimSun', serif;
  min-height: 100vh;
  overflow: hidden;
  /* 水墨宣纸纹理 */
  background-image:
    radial-gradient(ellipse at 15% 30%, rgba(200, 180, 150, 0.04) 0%, transparent 50%),
    radial-gradient(ellipse at 85% 70%, rgba(200, 180, 150, 0.03) 0%, transparent 50%),
    radial-gradient(ellipse at 50% 50%, rgba(30, 25, 18, 0.8) 0%, transparent 80%),
    linear-gradient(180deg, #0a0a0f 0%, #12100c 30%, #1a1510 60%, #0a0a0f 100%);
  background-attachment: fixed;
}

/* ── Tooltip (印章风格) ──────────────────────────────────────────────────── */

.wuxia-tooltip {
  position: fixed;
  z-index: 9999;
  background-color: #1a120d;
  color: var(--text-secondary);
  border: 1px solid var(--cinnabar-glow);
  border-left: 2px solid var(--cinnabar);
  border-radius: 2px;
  padding: 4px 10px;
  font-size: 0.75rem;
  line-height: 1.4;
  white-space: nowrap;
  pointer-events: none;
  box-shadow:
    0 2px 8px rgba(0, 0, 0, 0.5),
    inset 0 0 12px rgba(192, 57, 43, 0.05);
  animation: tooltip-ink-in 0.2s ease;
  font-family: 'Noto Serif SC', serif;
  letter-spacing: 0.02em;
}

@keyframes tooltip-ink-in {
  from {
    opacity: 0;
    transform: translateY(3px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

/* ── Scrollbar (古卷风格) ────────────────────────────────────────────────── */

::-webkit-scrollbar {
  width: 5px;
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  background: #c9b89633;
  border-radius: 3px;
}

::-webkit-scrollbar-thumb:hover {
  background: #c9b89655;
}
</style>
