/** Display formatting shared by every section. */

export const usd = (v: number, digits = 2) =>
  '$' + v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })

export const num = (v: number, digits = 1) =>
  v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })

/** "2026-11-17" -> "Nov 17". Noon avoids the date shifting across time zones. */
export const shortDate = (isoDay: string) =>
  new Date(isoDay + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
