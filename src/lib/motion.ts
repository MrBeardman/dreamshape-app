// One motion vocabulary for the whole app. Components pull durations, springs,
// curves and the stagger from here; CSS uses the matching variables in
// styles/variables.css (--ease-out, --ease-spring, --duration-reveal, --stagger...).
// Rules: animate transform and opacity only; springs or strong ease-out, never
// linear or the default `ease`; reduced motion keeps opacity and drops movement.

export const ease = {
  /** Entrances, exits, most UI. Expo-like: use for opacity and small moves, never a big colour area (reads as a flash). */
  out: [0.23, 1, 0.32, 1],
  /** Sheets and drawers (iOS-like). */
  drawer: [0.32, 0.72, 0, 1],
  /** Something moving on screen from A to B. */
  inOut: [0.77, 0, 0.175, 1],
  /** Light sweeps (gold wash, shimmer): easeInOutCubic, soft at both ends so a colour band never flashes. */
  sweep: [0.65, 0, 0.35, 1],
} as const

/** Seconds. Mirrors --duration-* in variables.css. */
export const dur = {
  press: 0.12,
  fast: 0.16,
  base: 0.22,
  /** Section and list entrances (Reveal). */
  reveal: 0.34,
  /** Page and tab crossfades. */
  page: 0.26,
  modal: 0.36,
  /** Charts drawing in, counters counting up. */
  chart: 0.8,
  delight: 0.56,
} as const

/** Seconds between staggered siblings (sections, cards, rows). */
export const STAGGER = 0.045
/** Long lists stop adding delay after this many rows, so row 40 is not late. */
export const STAGGER_CAP = 10
/** Entrance rise in px. */
export const RISE = 10

/** Delay for the i-th staggered item, capped. */
export const staggerDelay = (i: number, base = 0) => base + Math.min(Math.max(i, 0), STAGGER_CAP) * STAGGER

export const spring = {
  /** Default: critically damped, no overshoot. */
  ui: { type: 'spring', bounce: 0, duration: 0.35 },
  /** Pushed pages sliding in. */
  page: { type: 'spring', bounce: 0, duration: 0.42 },
  /** Sheet release after a drag: a touch of bounce because a flick preceded it. */
  sheet: { type: 'spring', bounce: 0.12, duration: 0.45 },
  /** Crossfades, colour washes, list and stack pushes: critically damped, no overshoot. */
  soft: { type: 'spring', bounce: 0, duration: 0.45 },
  /** Nav pill, sidebar indicator, segmented thumbs: the from-rest spring (damping ~0.55, ~12% overshoot). */
  nav: { type: 'spring', bounce: 0.45, duration: 0.5 },
  /** Checkbox and set-tick pop, rings, knobs: same from-rest spring. Motion springs start at zero velocity. */
  pop: { type: 'spring', bounce: 0.45, duration: 0.5 },
  /** Rare reward moments only (PR, rank-up, all habits done). */
  reward: { type: 'spring', bounce: 0.3, duration: 0.6 },
} as const

/** Reduced motion: a short fade replaces every movement. */
export const reducedFade = { duration: 0.15 } as const
