/** The DreamShape wordmark: condensed display type and one small gold-leaf bar. */
export default function Wordmark({ className, size }: { className?: string; size?: number }) {
  return (
    <span className={['wordmark', className].filter(Boolean).join(' ')} style={size ? { fontSize: size } : undefined}>
      <span className="wordmark-mark" aria-hidden />
      DreamShape
    </span>
  )
}
