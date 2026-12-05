import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { dur, ease } from '../../lib/motion'

/**
 * Text that changes without a hard swap: old and new share one grid cell, the
 * old one fades up and out while the new one fades up and in. Reduced motion:
 * a plain crossfade.
 */
export default function CrossfadeText({ text, className }: { text: string; className?: string }) {
  const reduce = useReducedMotion()
  return (
    <span className={['xfade', className].filter(Boolean).join(' ')}>
      <AnimatePresence initial={false}>
        <motion.span
          key={text}
          className="xfade-item"
          initial={{ opacity: 0, y: reduce ? 0 : 8 }}
          animate={{ opacity: 1, y: 0, transition: { duration: dur.reveal, ease: ease.out, delay: 0.06 } }}
          exit={{ opacity: 0, y: reduce ? 0 : -8, transition: { duration: dur.fast, ease: ease.out } }}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
