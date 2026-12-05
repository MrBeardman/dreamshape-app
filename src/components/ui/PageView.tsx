import type { ReactNode, Ref } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { dur, ease, spring } from '../../lib/motion'

/**
 * How a screen change moves. Pass the same object as <AnimatePresence custom>
 * and as each PageView's `move`, so the leaving screen reads the latest value.
 * - dir: +1 forward (tab to the right), -1 back, 0 no direction.
 * - dy:  the scroll jump made at the switch (new scrollTop - old). The leaving
 *        screen is offset by it for its last frames, so it stays where it was
 *        instead of jumping with the scroll reset.
 */
export interface PageMove { dir: number; dy: number }
export const STILL: PageMove = { dir: 0, dy: 0 }

/**
 * Screen-level transition wrapper. Render as a keyed child of
 * <AnimatePresence mode="popLayout" custom={move}>.
 * - tab:  shared-axis crossfade: the new tab slides 20px in from the side it
 *         sits on in the nav, the old one drifts out the other way.
 * - push: deeper screens come in from the right on a no-bounce spring and
 *         leave back to the right (same path).
 * - fade: crossfade with a slight settle in scale (workout, tabs <-> push).
 * x/y/scale shorthands on purpose: at rest Motion writes transform: none, so
 * position: fixed/sticky children (nav, sticky footers) keep the viewport as
 * their containing block. Reduced motion keeps only the crossfade.
 */
export default function PageView({ kind, move = STILL, children, ref, className }: { kind: 'tab' | 'push' | 'fade'; move?: PageMove; children: ReactNode; ref?: Ref<HTMLDivElement>; className?: string }) {
  const reduce = useReducedMotion()
  const variants = {
    enter: (m: PageMove) => (
      reduce ? { opacity: 0 }
        : kind === 'tab' ? { opacity: 0, x: m.dir * 20, y: 0, scale: 1 }
          : kind === 'push' ? { opacity: 0, x: 40, y: 0, scale: 1 }
            : { opacity: 0, x: 0, y: 0, scale: 0.985 }
    ),
    center: {
      opacity: 1, x: 0, y: 0, scale: 1,
      transition: kind === 'push' && !reduce
        ? { ...spring.page, opacity: { duration: dur.page, ease: ease.out } }
        : { duration: dur.page, ease: ease.out },
    },
    exit: (m: PageMove) => ({
      opacity: 0,
      ...(reduce ? {} : kind === 'tab' ? { x: m.dir * -20 } : kind === 'push' ? { x: 40 } : { scale: 0.99 }),
      y: m.dy,
      transition: { duration: dur.fast, ease: ease.out, y: { duration: 0 } },
    }),
  }
  return (
    <motion.div
      ref={ref}
      className={['page-view', className].filter(Boolean).join(' ')}
      custom={move}
      variants={variants}
      initial="enter"
      animate="center"
      exit="exit"
    >
      {children}
    </motion.div>
  )
}
