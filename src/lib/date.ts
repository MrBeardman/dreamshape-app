// Calendar dates are local dates. `Date#toISOString()` converts to UTC first,
// which turns local midnight into the previous day anywhere east of UTC
// (e.g. Sat 24 Oct 00:00 CET is Fri 23 Oct 22:00 UTC). Always key days with this.
export function localDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
