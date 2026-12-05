import Odometer from './Odometer'

/**
 * A number that rolls in when it first appears and rolls to the new value
 * when it changes (odometer digits, see Odometer). Kept as a thin wrapper so
 * call sites pass a number and a formatter.
 */
export default function CountUp({ value, format = (n: number) => String(Math.round(n)), delay = 0, className = 'num' }: { value: number; format?: (n: number) => string; delay?: number; duration?: number; className?: string }) {
  return <Odometer text={format(value)} delay={delay} className={className} />
}
