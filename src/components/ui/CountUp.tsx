import { useEffect, useRef } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import { dur, ease } from '../../lib/motion'

/**
 * A number that counts up from 0 when it first appears and tweens from the old
 * value whenever it changes. Writes text straight to the node, so React does
 * not re-render 60 times a second. Reduced motion shows the value at once.
 */
export default function CountUp({ value, format = (n: number) => String(Math.round(n)), delay = 0, duration = dur.chart, className = 'num' }: { value: number; format?: (n: number) => string; delay?: number; duration?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef<number | null>(null)
  const reduce = useReducedMotion()
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const from = shown.current ?? 0
    if (reduce || from === value) { node.textContent = format(value); shown.current = value; return }
    const first = shown.current === null
    const controls = animate(from, value, {
      duration: first ? duration : Math.min(duration, 0.5),
      delay: first ? delay : 0,
      ease: ease.out,
      onUpdate: v => { shown.current = v; node.textContent = format(v) },
      onComplete: () => { shown.current = value },
    })
    return () => controls.stop()
    // format is a pure formatter; re-running on its identity would restart the count
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, delay, duration, reduce])
  return <span ref={ref} className={className}>{format(reduce ? value : 0)}</span>
}
