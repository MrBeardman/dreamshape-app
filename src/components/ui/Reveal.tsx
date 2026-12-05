import type { CSSProperties, ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { RISE, dur, ease, staggerDelay } from '../../lib/motion'

type Tag = 'div' | 'section' | 'li' | 'ul' | 'header' | 'p' | 'dl' | 'span' | 'tr'

const tags = {
  div: motion.div, section: motion.section, li: motion.li, ul: motion.ul,
  header: motion.header, p: motion.p, dl: motion.dl, span: motion.span, tr: motion.tr,
}

interface RevealProps {
  /** Position in the screen's entrance order: delay = index x STAGGER (capped). */
  index?: number
  /** Extra delay in seconds before this item's slot (e.g. after a header). */
  delay?: number
  as?: Tag
  className?: string
  style?: CSSProperties
  children?: ReactNode
  id?: string
  role?: string
  'aria-label'?: string
  'aria-labelledby'?: string
}

/**
 * The one entrance. Every section, card and list row on every screen comes in
 * the same way: fade + a 10px rise, ease-out, 45ms after the one before it.
 * Self-contained (no parent orchestration), so a row that mounts later, e.g.
 * when data arrives, eases in too instead of popping. Reduced motion: fade only.
 * `y` (not a transform string) so the element rests at transform: none and
 * sticky/fixed children keep working.
 */
export default function Reveal({ index = 0, delay = 0, as = 'div', children, ...rest }: RevealProps) {
  const reduce = useReducedMotion()
  const Comp = tags[as]
  return (
    <Comp
      initial={{ opacity: 0, y: reduce ? 0 : RISE }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0.15 : dur.reveal, ease: ease.out, delay: staggerDelay(index, delay) }}
      {...rest}
    >
      {children}
    </Comp>
  )
}
