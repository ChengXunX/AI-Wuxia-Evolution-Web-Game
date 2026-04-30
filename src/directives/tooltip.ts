import type { Directive } from 'vue'

const TOOLTIP_DELAY = 600 // ms before showing
const TOOLTIP_GAP = 8 // px between element and tooltip

let activeTooltip: HTMLElement | null = null
let hideTimeout: ReturnType<typeof setTimeout> | null = null
let hoveredElement: HTMLElement | null = null

// Store cleanup functions per element to avoid custom properties on HTMLElement
const cleanupMap = new WeakMap<HTMLElement, () => void>()

// Global click listener to dismiss tooltip immediately on any click
let clickListenerAdded = false
function onDocumentClick(): void {
  hideTooltipImmediate()
}

function clearHideTimeout(): void {
  if (hideTimeout) {
    clearTimeout(hideTimeout)
    hideTimeout = null
  }
}

function hideTooltip(): void {
  clearHideTimeout()
  hideTimeout = setTimeout(() => {
    if (activeTooltip) {
      activeTooltip.remove()
      activeTooltip = null
    }
  }, 100)
}

function hideTooltipImmediate(): void {
  clearHideTimeout()
  if (activeTooltip) {
    activeTooltip.remove()
    activeTooltip = null
  }
}

function cancelHide(): void {
  clearHideTimeout()
}

function showTooltip(el: HTMLElement, text: string): void {
  clearHideTimeout()

  // Remove any existing tooltip first
  if (activeTooltip) {
    activeTooltip.remove()
    activeTooltip = null
  }

  const tip = document.createElement('div')
  tip.className = 'wuxia-tooltip'
  tip.textContent = text
  document.body.appendChild(tip)
  activeTooltip = tip

  // Keep tooltip visible when mouse moves onto it
  tip.addEventListener('mouseenter', () => {
    cancelHide()
  })
  tip.addEventListener('mouseleave', () => {
    hideTooltip()
  })

  // Position: center above the element
  const rect = el.getBoundingClientRect()
  const tipRect = tip.getBoundingClientRect()
  let left = rect.left + rect.width / 2 - tipRect.width / 2
  let top = rect.top - tipRect.height - TOOLTIP_GAP

  // Keep within viewport
  if (left < 8) left = 8
  if (left + tipRect.width > window.innerWidth - 8) {
    left = window.innerWidth - tipRect.width - 8
  }
  if (top < 8) {
    // Flip below if no room above
    top = rect.bottom + TOOLTIP_GAP
  }

  tip.style.left = `${left}px`
  tip.style.top = `${top}px`
}

export const vTooltip: Directive<HTMLElement, string | undefined> = {
  mounted(el, binding) {
    const text = binding.value
    if (!text) return

    // Register global click listener once to dismiss tooltips on any click
    if (!clickListenerAdded) {
      document.addEventListener('click', onDocumentClick, true)
      clickListenerAdded = true
    }

    let showTimeout: ReturnType<typeof setTimeout> | null = null
    let currentText = text

    el.addEventListener('mouseenter', () => {
      hoveredElement = el
      clearHideTimeout()
      showTimeout = setTimeout(() => {
        showTooltip(el, currentText)
      }, TOOLTIP_DELAY)
    })

    el.addEventListener('mouseleave', () => {
      hoveredElement = null
      if (showTimeout) {
        clearTimeout(showTimeout)
        showTimeout = null
      }
      hideTooltip()
    })

    // Store cleanup reference
    cleanupMap.set(el, () => {
      if (showTimeout) clearTimeout(showTimeout)
    })

    // Update stored text when binding changes
    ;(el as any)._tooltipCurrentText = () => currentText
    ;(el as any)._tooltipUpdateText = (newText: string) => { currentText = newText }
  },

  updated(el, binding) {
    const newText = binding.value
    if (!newText) return
    // Always keep stored text in sync with latest binding value
    const updater = (el as any)._tooltipUpdateText
    if (updater) updater(newText)
    // If tooltip is currently visible, update its text immediately
    if (activeTooltip && el.matches(':hover')) {
      activeTooltip.textContent = newText
    }
  },

  unmounted(el) {
    cleanupMap.get(el)?.()
    cleanupMap.delete(el)
    if (hoveredElement === el) hoveredElement = null
    if (activeTooltip && !document.body.contains(activeTooltip)) {
      activeTooltip = null
    }
  },
}
