import { motion, useReducedMotion } from 'motion/react'
import type { CSSProperties } from 'react'
import { spring } from '../../lib/motion'

interface MedallionProps {
  /** Engraved numeral or monogram ("IV", "30", "PR"). */
  mark: string
  /** CSS background for the metal, normally a rank gradient token. */
  medal?: string
  /** Diameter in px. */
  size?: number
  /** Not yet earned: a plain graphite disc with a faint mark. */
  locked?: boolean
  /** Flip in once (rank-up / unlock). Rare, so it may use the reward spring. */
  flip?: boolean
  className?: string
  title?: string
}

/**
 * A struck-metal disc with an engraved mark. Replaces the emoji ranks and
 * achievements: the metal says the tier, the mark says what it is.
 */
export default function Medallion({ mark, medal = 'var(--rank-gold)', size = 40, locked, flip, className, title }: MedallionProps) {
  const reduce = useReducedMotion()
  const style = { '--medal': medal, '--size': `${size}px` } as CSSProperties
  const classes = ['medallion', locked && 'medallion--locked', mark.length > 2 && 'medallion--long', className].filter(Boolean).join(' ')
  const content = <span className="medallion-mark" aria-hidden>{mark}</span>

  if (flip && !locked) {
    return (
      <motion.span
        className={classes}
        style={style}
        title={title}
        initial={reduce ? { opacity: 0 } : { transform: 'perspective(400px) rotateY(90deg)' }}
        animate={reduce ? { opacity: 1 } : { transform: 'perspective(400px) rotateY(0deg)' }}
        transition={reduce ? { duration: 0.15 } : spring.reward}
      >
        {content}
      </motion.span>
    )
  }
  return <span className={classes} style={style} title={title}>{content}</span>
}
