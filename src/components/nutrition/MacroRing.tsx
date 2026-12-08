import type { ReactNode } from 'react'

/**
 * How a ring is judged:
 * - target: aim to land near the goal (calories, carbs, fat); going over turns red.
 * - min: a floor (protein, fiber); reaching it is good and going over is fine.
 * - max: a ceiling (saturated fat); staying under is good.
 */
export type RingKind = 'target' | 'min' | 'max'
export type RingTone = 'low' | 'mid' | 'good' | 'over'

export function ringTone(value: number, goal: number, kind: RingKind): RingTone {
  const r = goal > 0 ? value / goal : 0
  if (kind === 'max') return r > 1 ? 'over' : r >= 0.8 ? 'mid' : 'good'
  if (r > 1.1 && kind === 'target') return 'over'
  if (r >= 0.9) return 'good'
  return r >= 0.5 ? 'mid' : 'low'
}

interface RingProps {
  value: number
  goal: number
  kind: RingKind
  size: number
  stroke: number
  label: string
  unit: string
  children?: ReactNode
}

export default function MacroRing({ value, goal, kind, size, stroke, label, unit, children }: RingProps) {
  const ratio = goal > 0 ? value / goal : 0
  const pct = Math.max(0, Math.min(ratio, 1))
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const tone = ringTone(value, goal, kind)
  return (
    <div
      className={`nut-ring nut-ring--${tone}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: ${Math.round(value)} of ${goal} ${unit}, ${Math.round(ratio * 100)} percent`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle className="nut-ring-track" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} />
        <circle
          className="nut-ring-fill"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="nut-ring-center">{children}</div>
    </div>
  )
}
