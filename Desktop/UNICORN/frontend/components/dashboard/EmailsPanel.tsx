"use client"
/**
 * The two emails VectriOS sends (services/change_notifications): the alert the night a change is
 * confirmed, and the weekly brief. Each can be turned off here or from a link in the email.
 *
 * Under each one, what happened to it (8 Dec 2026), from the delivery records: the last email sent,
 * or the one that could not be delivered, with the provider's reason and whether VectriOS will try
 * again - so nobody has to search the server logs to know whether an email went out.
 */
import { useEffect, useState } from "react"
import { apiFetch } from "@/lib/api"
import { fmtDay } from "@/lib/dates"

type Sent = { at: string; changes?: number; from?: string; to?: string }
type Problem = { since: string; attempts: number; reason: string | null; retrying: boolean; from?: string; to?: string }
type Kind = { last_sent: Sent | null; problem: Problem | null }
type Check = { at: string; emails_on: boolean; outcome: string | null }
type Delivery = { emails_on: boolean; alert: Kind; weekly: Kind; last_check?: Check | null }
type Settings = { alerts: boolean; weekly: boolean; email: string | null; delivery?: Delivery }

/** "Dec 7, 03:04 UTC": the readings and the emails run on UTC, like every date on the dashboard. */
function dayTime(iso: string): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return fmtDay(iso)
  return `${fmtDay(iso)}, ${d.toISOString().slice(11, 16)} UTC`
}

/** On where it counts: in the nightly job once it has run, otherwise the website's own setting. */
const nightOn = (d?: Delivery) => !!d && (d.last_check ? d.last_check.emails_on : d.emails_on)
const week = (x: { from?: string; to?: string }) => (x.from && x.to ? ` for ${fmtDay(x.from)} – ${fmtDay(x.to)}` : "")
const times = (n: number) => (n === 1 ? "1 try" : `${n} tries`)

/**
 * What the nightly job - which sends the emails, with settings of its own - did for this account
 * last night (12 Dec 2026). Where it has not run yet, the website's own setting is all there is.
 */
function NightLine({ d }: { d?: Delivery }) {
  if (!d) return null
  const c = d.last_check
  const box = "text-sm mt-3 p-3 rounded-lg border"
  if (!c) {
    return d.emails_on ? null : (
      <p className={`${box} text-gray-700 bg-gray-50 border-gray-200`}>
        Emails are not switched on for this account yet. Your choices below are kept for when they are.
      </p>
    )
  }
  const age = Date.now() - new Date(c.at).getTime()
  if (!c.emails_on) {
    return (
      <p className={`${box} text-amber-800 bg-amber-50 border-amber-200`} role="status">
        After the nightly reading of {dayTime(c.at)}, emails were switched off for this account: nothing was sent.
        Your choices below are kept for when they are on.
      </p>
    )
  }
  if (age > 36 * 3600 * 1000) {
    return (
      <p className={`${box} text-amber-800 bg-amber-50 border-amber-200`} role="status">
        Emails were last checked after the nightly reading of {dayTime(c.at)}; no nightly reading has reached them since.
      </p>
    )
  }
  const what = c.outcome === "sent" ? "an email was sent" : c.outcome === "failed" ? "an email could not be delivered (below)"
    : c.outcome === "nothing due" ? "nothing was due" : c.outcome === "no owner email" ? "the account has no email address to send to"
    : c.outcome?.startsWith("error") ? "the email step stopped on an error" : "checked"
  return <p className="text-xs text-gray-500 mt-2">Last checked after the nightly reading of {dayTime(c.at)}: {what}.</p>
}

function DeliveryLine({ kind, k, on }: { kind: "alert" | "weekly"; k?: Kind; on: boolean }) {
  if (!k) return null
  const p = k.problem, s = k.last_sent
  if (p) {
    const what = kind === "weekly" ? `The weekly brief${week(p)}` : "A change alert"
    const why = `${times(p.attempts)}${p.reason ? `: ${p.reason}` : ""}`
    return (
      <p className="text-xs text-amber-700 mt-2" role="status">
        {what} could not be delivered ({dayTime(p.since)}, {why}).{" "}
        {p.retrying
          ? "VectriOS tries again after the next nightly reading."
          : <>VectriOS has stopped trying. Write to <a href="mailto:support@vectrios.com" className="underline">support@vectrios.com</a>.</>}
        {s ? ` Last delivered: ${dayTime(s.at)}.` : ""}
      </p>
    )
  }
  if (s) {
    const extra = kind === "alert" && s.changes ? ` (${s.changes === 1 ? "1 change" : `${s.changes} changes`})` : week(s)
    return <p className="text-xs text-gray-600 mt-2">Last sent {dayTime(s.at)}{extra}.</p>
  }
  if (!on) return null
  return (
    <p className="text-xs text-gray-500 mt-2">
      {kind === "alert"
        ? "None sent yet: one goes out the night a change is confirmed."
        : "None sent yet: the first goes out after Monday's nightly reading."}
    </p>
  )
}

function Toggle({ on, busy, onChange, label }: { on: boolean; busy: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button" role="switch" aria-checked={on} aria-label={label} disabled={busy}
      onClick={() => onChange(!on)}
      className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-50 ${on ? "bg-indigo-600" : "bg-gray-300"}`}
    >
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${on ? "translate-x-4" : "translate-x-0.5"}`} />
    </button>
  )
}

export default function EmailsPanel({ companyId }: { companyId: string | null }) {
  const [s, setS] = useState<Settings | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!companyId) return
    apiFetch(`/notification-settings/${companyId}`)
      .then(async (r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(setS)
      .catch((e) => setErr(e instanceof Error ? e.message : "Could not load"))
  }, [companyId])

  async function save(patch: Partial<Settings>) {
    if (!companyId || !s) return
    setBusy(true); setErr(null)
    try {
      const r = await apiFetch(`/notification-settings/${companyId}`, { method: "PUT", body: JSON.stringify(patch) })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const d = await r.json()
      setS({ ...s, ...d })
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save")
    } finally { setBusy(false) }
  }

  if (!companyId) return null
  return (
    <div className="mt-6 bg-white border border-gray-200 rounded-2xl p-6">
      <h3 className="text-base font-semibold text-gray-900">Emails</h3>
      <p className="text-sm text-gray-500 mt-0.5">
        {s?.email ? <>Sent to {s.email}.</> : "Sent to the account's address."} Each email carries the quotes, pages and dates, and a link to stop it.
      </p>
      {err && <p className="text-sm text-red-600 mt-2">Could not load or save your email settings ({err}).</p>}
      <NightLine d={s?.delivery} />
      {s && (
        <div className="mt-4 space-y-3">
          <div className="flex items-start justify-between gap-4 p-4 rounded-xl border border-gray-100 bg-gray-50">
            <div>
              <p className="text-sm font-medium text-gray-900">Change alerts</p>
              <p className="text-xs text-gray-500">The night a change on your site or a competitor&apos;s is confirmed: what it said before, what it says now, the page and the dates.</p>
              <DeliveryLine kind="alert" k={s.delivery?.alert} on={s.alerts && nightOn(s.delivery)} />
            </div>
            <Toggle on={s.alerts} busy={busy} onChange={(v) => save({ alerts: v })} label="Change alerts" />
          </div>
          <div className="flex items-start justify-between gap-4 p-4 rounded-xl border border-gray-100 bg-gray-50">
            <div>
              <p className="text-sm font-medium text-gray-900">Weekly brief</p>
              <p className="text-xs text-gray-500">Every Monday: what changed last week, what did not, and how the readings went - nights read, readings that failed, pages read.</p>
              <DeliveryLine kind="weekly" k={s.delivery?.weekly} on={s.weekly && nightOn(s.delivery)} />
            </div>
            <Toggle on={s.weekly} busy={busy} onChange={(v) => save({ weekly: v })} label="Weekly brief" />
          </div>
        </div>
      )}
    </div>
  )
}
