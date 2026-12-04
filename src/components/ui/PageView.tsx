import type { ReactNode, Ref } from 'react'
import { motion } from 'motion/react'
import { ease, spring } from '../../lib/motion'

/**
 * Screen-level transition wrapper. Render as a keyed child of
 * <AnimatePresence mode="popLayout" initial={false}>.
 * - tab  (M1): fade in with a 6px rise, fade out only.
 * - push (M2): in from the right, back out to the right (same path).
 * x/y shorthands on purpose: at rest Motion writes transform: none, so
 * position: fixed/sticky children (nav, sticky footers) keep the viewport
 * as their containing block. Reduced motion (MotionConfig "user") drops
 * the travel and keeps the fade.
 */
export default function PageView({ kind, children, ref, className }: { kind: 'tab' | 'push' | 'fade'; children: ReactNode; ref?: Ref<HTMLDivElement>; className?: string }) {
  const v = kind === 'push'
    ? { initial: { opacity: 0, x: 24 }, animate: { opacity: 1, x: 0, transition: spring.ui }, exit: { opacity: 0, x: 24, transition: { duration: 0.16, ease: ease.out } } }
    : kind === 'tab'
      ? { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0, transition: { duration: 0.18, ease: ease.out } }, exit: { opacity: 0, transition: { duration: 0.12, ease: ease.out } } }
      : { initial: { opacity: 0 }, animate: { opacity: 1, transition: { duration: 0.18, ease: ease.out } }, exit: { opacity: 0, transition: { duration: 0.12, ease: ease.out } } }
  return (
    <motion.div ref={ref} className={['page-view', className].filter(Boolean).join(' ')} initial={v.initial} animate={v.animate} exit={v.exit}>
      {children}
    </motion.div>
  )
}
