import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { dur, ease } from '../../lib/motion'

/**
 * Content that swaps on a control (segmented range, tab): the old view fades
 * out quickly, then the new one fades and rises in. No hard swap.
 */
export default function SwapFade({ k, children, className }: { k: string; children: ReactNode; className?: string }) {
  const reduce = useReducedMotion()
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={k}
        className={className}
        initial={{ opacity: 0, y: reduce ? 0 : 6 }}
        animate={{ opacity: 1, y: 0, transition: { duration: dur.base, ease: ease.out } }}
        exit={{ opacity: 0, transition: { duration: 0.1, ease: ease.out } }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  )
}
