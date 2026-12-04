import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { motion, useDragControls, useReducedMotion, type PanInfo } from 'motion/react'
import { X } from 'lucide-react'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { ease, spring } from '../../lib/motion'

interface SheetProps {
  onClose: () => void
  /** Visible title; also labels the dialog. */
  title?: ReactNode
  /** Label for the dialog when there is no visible title. */
  ariaLabel?: string
  children: ReactNode
  /** Footer actions, kept outside the scrolling body. */
  footer?: ReactNode
  /** Taller sheet for long content (charts, history). */
  tall?: boolean
  /** Wider dialog on desktop. */
  wide?: boolean
  /** alertdialog for confirmations. */
  role?: 'dialog' | 'alertdialog'
  /** Stacking order when a sheet opens over another one. */
  zIndex?: number
  /** Close when the scrim is clicked (off for confirmations mid-flow). */
  dismissible?: boolean
  className?: string
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * The one sheet. Render it inside <AnimatePresence> and unmount it to close:
 * it then leaves the way it came (down on phones, scale+fade on desktop).
 * Phones: bottom sheet, drag the grabber or header down to dismiss (velocity
 * aware). Desktop (768px+): centred dialog. Focus is trapped, Esc closes,
 * focus returns to the trigger.
 */
export default function Sheet({
  onClose, title, ariaLabel, children, footer, tall, wide, role = 'dialog', zIndex = 200, dismissible = true, className,
}: SheetProps) {
  const reduce = useReducedMotion()
  const desktop = useMediaQuery('(min-width: 768px)')
  const drag = useDragControls()
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  // Focus management + Esc + background scroll lock
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const panel = panelRef.current
    const first = panel?.querySelector<HTMLElement>('[autofocus], ' + FOCUSABLE)
    ;(first ?? panel)?.focus({ preventScroll: true })
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); closeRef.current(); return }
      if (e.key !== 'Tab' || !panel) return
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(el => el.offsetParent !== null)
      if (items.length === 0) { e.preventDefault(); return }
      const firstEl = items[0], lastEl = items[items.length - 1]
      if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus() }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus() }
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.body.style.overflow = prevOverflow
      previous?.focus?.({ preventScroll: true })
    }
  }, [])

  const canDrag = !desktop && !reduce

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 120 || info.velocity.y > 600) closeRef.current()
  }

  // Phones: up from the bottom edge and back down. Desktop: a small scale + fade.
  const panelMotion = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }
    : desktop
      ? {
          initial: { opacity: 0, transform: 'scale(0.97)' },
          animate: { opacity: 1, transform: 'scale(1)' },
          exit: { opacity: 0, transform: 'scale(0.97)', transition: { duration: 0.15, ease: ease.out } },
          transition: { duration: 0.22, ease: ease.out },
        }
      : {
          initial: { y: '100%' },
          animate: { y: 0 },
          exit: { y: '100%', transition: { duration: 0.28, ease: ease.drawer } },
          transition: { duration: 0.36, ease: ease.drawer },
        }

  return createPortal(
    <div className="ds-sheet-root" style={{ zIndex }}>
      <motion.div
        className="ds-sheet-scrim"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reduce ? 0.15 : 0.22, ease: ease.out }}
        onClick={dismissible ? onClose : undefined}
        aria-hidden
      />
      <motion.div
        ref={panelRef}
        className={['ds-sheet', tall && 'ds-sheet--tall', wide && 'ds-sheet--wide', className].filter(Boolean).join(' ')}
        role={role}
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : ariaLabel}
        tabIndex={-1}
        {...panelMotion}
        drag={canDrag ? 'y' : false}
        dragListener={false}
        dragControls={drag}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.05, bottom: 0.6 }}
        dragTransition={{ bounceStiffness: 400, bounceDamping: 36 }}
        dragSnapToOrigin
        onDragEnd={onDragEnd}
      >
        <div
          className="ds-sheet-head"
          onPointerDown={canDrag ? (e) => drag.start(e) : undefined}
          style={canDrag ? { touchAction: 'none' } : undefined}
        >
          {!desktop && <span className="ds-sheet-grabber" aria-hidden />}
          {title && <h2 className="ds-sheet-title" id={titleId}>{title}</h2>}
          {desktop && dismissible && role === 'dialog' && (
            <button type="button" className="ds-sheet-close" onClick={onClose} aria-label="Close">
              <X aria-hidden />
            </button>
          )}
        </div>
        <div className="ds-sheet-body">{children}</div>
        {footer && <div className="ds-sheet-footer">{footer}</div>}
      </motion.div>
    </div>,
    document.body
  )
}

// Re-exported so callers can match sheet timing elsewhere.
export const sheetSpring = spring.sheet
