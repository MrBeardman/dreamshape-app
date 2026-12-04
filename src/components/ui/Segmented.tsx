import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { spring } from '../../lib/motion'

interface SegmentedProps<T extends string> {
  /** Unique per control on screen: names the shared thumb (layoutId). */
  id: string
  options: { value: T; label: ReactNode }[]
  value: T
  onChange: (value: T) => void
  size?: 'sm' | 'md'
  ariaLabel: string
  className?: string
}

/**
 * Segmented control with one thumb that slides between options (M11).
 * The thumb is a shared layoutId, so it travels instead of blinking; with
 * reduced motion MotionConfig makes the move instant.
 */
export default function Segmented<T extends string>({ id, options, value, onChange, size = 'md', ariaLabel, className }: SegmentedProps<T>) {
  return (
    <div className={['seg', `seg--${size}`, className].filter(Boolean).join(' ')} role="tablist" aria-label={ariaLabel}>
      {options.map(o => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            className={`seg-btn${active ? ' active' : ''}`}
            onClick={() => onChange(o.value)}
          >
            {active && <motion.span layoutId={`seg-${id}`} className="seg-thumb" transition={spring.nav} aria-hidden />}
            <span className="seg-label">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}
