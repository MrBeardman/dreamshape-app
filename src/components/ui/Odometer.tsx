import { useEffect, useState } from 'react'

/**
 * Rolling digits. Each digit is a 0-9 strip that slides to its value on the
 * from-rest spring (--ease-spring), columns starting left to right 40ms apart.
 * Rolls up from 0 the first time it shows, then from the old value whenever the
 * value changes. Tabular figures, so nothing around it shifts. Non-digits
 * (":", ".", ",", "+") sit still. Pure CSS transitions on transform: they run
 * off the main thread. Reduced motion: the digits change in place.
 * Columns are keyed from the right, so units stay units when the length changes.
 */
export default function Odometer({ text, delay = 0, className = 'num' }: { text: string; delay?: number; className?: string }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    // Two frames: let the 0-state paint once so the first roll transitions.
    let b = 0
    const a = requestAnimationFrame(() => { b = requestAnimationFrame(() => setArmed(true)) })
    return () => { cancelAnimationFrame(a); cancelAnimationFrame(b) }
  }, [])
  const chars = [...text]
  const digitsTotal = chars.filter(c => c >= '0' && c <= '9').length
  let seen = 0
  return (
    <span className={['odo', className].filter(Boolean).join(' ')} aria-label={text} role="img">
      {chars.map((c, i) => {
        const fromRight = chars.length - i
        if (c < '0' || c > '9') return <span key={`s${fromRight}`} className="odo-sym" aria-hidden>{c}</span>
        const d = armed ? Number(c) : 0
        const order = seen++
        return (
          <span key={`d${fromRight}`} className="odo-col" aria-hidden>
            <span
              className="odo-strip"
              style={{ transform: `translateY(${-d * 10}%)`, transitionDelay: `${Math.round(delay * 1000) + (digitsTotal > 1 ? order * 40 : 0)}ms` }}
            >
              0<br />1<br />2<br />3<br />4<br />5<br />6<br />7<br />8<br />9
            </span>
          </span>
        )
      })}
    </span>
  )
}
