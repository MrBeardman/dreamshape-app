import { useEffect, useRef } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import { ease } from '../../lib/motion'

/**
 * A number that counts up once when it mounts (M7). Writes text directly to
 * the node, so React does not re-render 60 times a second. Reduced motion
 * shows the final value at once.
 */
export default function CountUp({ value, format = (n: number) => String(Math.round(n)), delay = 0, duration = 0.7 }: { value: number; format?: (n: number) => string; delay?: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduce = useReducedMotion()
  useEffect(() => {
    const node = ref.current
    if (!node) return
    if (reduce) { node.textContent = format(value); return }
    const controls = animate(0, value, {
      duration,
      delay,
      ease: ease.out,
      onUpdate: v => { node.textContent = format(v) },
    })
    return () => controls.stop()
    // format is a pure formatter; re-running on its identity would restart the count
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, delay, duration, reduce])
  return <span ref={ref} className="num">{format(reduce ? value : 0)}</span>
}
