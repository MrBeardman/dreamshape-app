import type { ReactNode, MouseEventHandler } from 'react'
import { ChevronRight } from 'lucide-react'

/**
 * Grouped inset list: one surface, hairline dividers, rows at least 52px.
 * Styles in styles/components/list.css. Use it for any list of things
 * (exercises, runs, habits, weight entries, settings) instead of a stack of
 * bordered cards.
 */
export function List({ children, className, label, ordered }: { children: ReactNode; className?: string; label?: string; ordered?: boolean }) {
  const Tag = ordered ? 'ol' : 'ul'
  return <Tag className={['ds-list', className].filter(Boolean).join(' ')} aria-label={label}>{children}</Tag>
}

interface ListRowProps {
  title: ReactNode
  caption?: ReactNode
  /** Leading element (check, index, handle). */
  leading?: ReactNode
  /** Right-aligned value or controls. */
  trail?: ReactNode
  /** Shows a chevron and makes the row a button. */
  onClick?: MouseEventHandler<HTMLButtonElement>
  chevron?: boolean
  danger?: boolean
  className?: string
  ariaLabel?: string
  /** Extra content under the title block (notes, bars). */
  children?: ReactNode
}

export function ListRow({ title, caption, leading, trail, onClick, chevron = !!onClick, danger, className, ariaLabel, children }: ListRowProps) {
  const cls = ['ds-list-row', danger && 'ds-list-row--danger', className].filter(Boolean).join(' ')
  const inner = (
    <>
      {leading}
      <span className="ds-list-main">
        <span className="ds-list-title">{title}</span>
        {caption && <span className="ds-list-caption">{caption}</span>}
        {children}
      </span>
      {trail && <span className="ds-list-trail">{trail}</span>}
      {chevron && <ChevronRight className="ds-list-chevron" aria-hidden />}
    </>
  )
  return (
    <li className="ds-list-item">
      {onClick
        ? <button type="button" className={cls} onClick={onClick} aria-label={ariaLabel}>{inner}</button>
        : <div className={cls}>{inner}</div>}
    </li>
  )
}
