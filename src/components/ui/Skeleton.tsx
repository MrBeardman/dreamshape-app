import type { CSSProperties } from 'react'

/**
 * Placeholder block that holds the space of content still loading, with a
 * slow sheen (transform only). Sized by the caller so the real content lands
 * where the skeleton was: no layout shift when it crossfades in.
 */
export default function Skeleton({ w = '100%', h = 14, r, className, style }: { w?: number | string; h?: number | string; r?: number | string; className?: string; style?: CSSProperties }) {
  return <span className={['skel', className].filter(Boolean).join(' ')} style={{ width: w, height: h, borderRadius: r, ...style }} aria-hidden />
}
