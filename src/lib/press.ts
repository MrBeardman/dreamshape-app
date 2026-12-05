// Press feedback for every pressable element, installed once (App).
// Pointer-down: scale to 0.97 (0.985 for full-width rows) in 120ms ease-out.
// Release: spring back with a slight overshoot (--ease-spring-soft), from
// wherever the press got to, so quick taps never snap.
// Uses the individual `scale` property through WAAPI: it composes with any
// transform a component animates and leaves existing CSS transitions alone.
// Reduced motion: no scaling (state colours still answer the tap).

const PRESSABLE = 'button, [role="button"], [role="tab"], a[href], .month-cal-cell, .heatmap-day, label.habit-log-checkbox'
const ROW = '.ds-list-row, .today-habit-hit, .home-card, .run-row, .exercise-row, .weight-tracker-card, .template-card, .habit-manage-open, .calendar-day-detail, .sidebar-nav-item, .sidebar-user, .ds-btn--block'
const SKIP = '.nav-item-start, .ds-sheet-head, .habit-drag-handle, [data-no-press], input, select, textarea'

const PRESS = { duration: 120, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
const RELEASE_EASE = 'linear(0, 0.035, 0.121, 0.236, 0.363, 0.49, 0.609, 0.715, 0.805, 0.878, 0.935, 0.978, 1.008, 1.028, 1.04, 1.045, 1.046, 1.043, 1.039, 1.033, 1.027, 1.021, 1.016, 1.012, 1.008, 1.005, 1.002, 1, 0.999, 0.998, 0.998, 0.998, 1)'

export function installPressFeedback(): () => void {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  let pressed: { el: HTMLElement; anim: Animation } | null = null

  const release = () => {
    if (!pressed) return
    const { el, anim } = pressed
    pressed = null
    const now = getComputedStyle(el).scale
    anim.cancel()
    if (!el.isConnected) return
    el.animate([{ scale: now === 'none' ? '1' : now }, { scale: '1' }], { duration: 420, easing: RELEASE_EASE })
  }

  const down = (e: PointerEvent) => {
    if (reduce.matches || e.button !== 0) return
    const target = e.target as Element | null
    if (!target || target.closest(SKIP)) return
    const el = target.closest<HTMLElement>(PRESSABLE)
    if (!el || (el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') return
    release()
    const to = el.matches(ROW) ? '0.985' : '0.97'
    pressed = { el, anim: el.animate([{ scale: '1' }, { scale: to }], { ...PRESS, fill: 'forwards' }) }
  }

  document.addEventListener('pointerdown', down, true)
  window.addEventListener('pointerup', release, true)
  window.addEventListener('pointercancel', release, true)
  window.addEventListener('blur', release)
  return () => {
    document.removeEventListener('pointerdown', down, true)
    window.removeEventListener('pointerup', release, true)
    window.removeEventListener('pointercancel', release, true)
    window.removeEventListener('blur', release)
  }
}
