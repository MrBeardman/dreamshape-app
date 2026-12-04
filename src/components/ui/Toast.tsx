import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'motion/react'
import { ease } from '../../lib/motion'

interface ToastProps {
  message: string
  /** Optional action, e.g. Undo. */
  actionLabel?: string
  onAction?: () => void
  /** Called when the toast times out (not after the action). */
  onTimeout: () => void
  duration?: number
}

/**
 * One toast at a time, above the bottom nav. Render inside <AnimatePresence>
 * keyed by an id so a new toast replaces the old one. Rises 12px in and
 * leaves the same way; reduced motion fades. Announced politely.
 */
export default function Toast({ message, actionLabel, onAction, onTimeout, duration = 5000 }: ToastProps) {
  const reduce = useReducedMotion()
  // Keep the latest callback without restarting the timer on every parent render
  const timeoutRef = useRef(onTimeout)
  useEffect(() => { timeoutRef.current = onTimeout })
  useEffect(() => {
    const t = window.setTimeout(() => timeoutRef.current(), duration)
    return () => window.clearTimeout(t)
  }, [duration])

  return createPortal(
    <motion.div
      className="ds-toast"
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, y: reduce ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reduce ? 0 : 12 }}
      transition={{ duration: 0.22, ease: ease.out }}
    >
      <span className="ds-toast-text">{message}</span>
      {actionLabel && onAction && (
        <button type="button" className="ds-toast-action" onClick={onAction}>{actionLabel}</button>
      )}
    </motion.div>,
    document.body,
  )
}
