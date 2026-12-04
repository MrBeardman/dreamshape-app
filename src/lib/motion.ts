// One motion vocabulary for the whole app (REVIEW section 3). Components pull
// springs and curves from here instead of inventing their own.
export const spring = {
  /** Default: critically damped, no overshoot. */
  ui: { type: 'spring', bounce: 0, duration: 0.35 },
  /** Sheet release after a drag: a touch of bounce because a flick preceded it. */
  sheet: { type: 'spring', bounce: 0.12, duration: 0.45 },
  /** Nav pill and segmented thumbs: fast and stiff, used tens of times a day. */
  nav: { type: 'spring', stiffness: 520, damping: 36, mass: 0.7 },
  /** Rare reward moments only (PR, rank-up). */
  reward: { type: 'spring', bounce: 0.3, duration: 0.6 },
} as const

export const ease = {
  out: [0.23, 1, 0.32, 1],
  drawer: [0.32, 0.72, 0, 1],
  inOut: [0.77, 0, 0.175, 1],
} as const

/** Reduced motion: a short fade replaces every movement. */
export const reducedFade = { duration: 0.15 } as const
