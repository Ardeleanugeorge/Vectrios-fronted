/**
 * One way to write a date on the dashboard (29 Nov 2026): day and month, the year only when it
 * is not this year ("Nov 28", "Dec 30, 2025"), always in UTC - the nightly readings, the
 * confirmations and the periods of Google and HubSpot are all dated in UTC, so a change confirmed
 * on Nov 28 reads Nov 28 in every section, wherever the reader is.
 */
export function fmtDay(iso?: string | null): string {
  if (!iso) return ""
  const s = String(iso)
  // a date alone is that day; a timestamp without a zone was stored in UTC
  const d = new Date(s.length === 10 ? s + "T00:00:00Z" : /[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + "Z")
  if (isNaN(d.getTime())) return ""
  const sameYear = d.getUTCFullYear() === new Date().getUTCFullYear()
  return d.toLocaleDateString("en-US", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }), timeZone: "UTC" })
}

/**
 * The two moments of a change: "first read Nov 27, confirmed Nov 28". A change recorded before
 * confirmation took one reading per day (29 Nov 2026) may have both on the same day; that is said,
 * not shown as two nights.
 */
export function readAndConfirmed(firstRead?: string | null, confirmed?: string | null): string {
  const f = fmtDay(firstRead), c = fmtDay(confirmed)
  if (f && c && f === c) return `first read and confirmed ${c} (two readings the same day)`
  if (f && c) return `first read ${f}, confirmed ${c}`
  return f ? `first read ${f}` : c ? `confirmed ${c}` : ""
}
