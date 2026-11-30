"use client"
/**
 * The two emails VectriOS sends (services/change_notifications): the alert the night a change is
 * confirmed, and the weekly brief. Each can be turned off here or from a link in the email.
 */
import { useEffect, useState } from "react"
import { apiFetch } from "@/lib/api"

type Settings = { alerts: boolean; weekly: boolean; email: string | null }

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
      {s && (
        <div className="mt-4 space-y-3">
          <div className="flex items-start justify-between gap-4 p-4 rounded-xl border border-gray-100 bg-gray-50">
            <div>
              <p className="text-sm font-medium text-gray-900">Change alerts</p>
              <p className="text-xs text-gray-500">The night a change on your site or a competitor&apos;s is confirmed: what it said before, what it says now, the page and the dates.</p>
            </div>
            <Toggle on={s.alerts} busy={busy} onChange={(v) => save({ alerts: v })} label="Change alerts" />
          </div>
          <div className="flex items-start justify-between gap-4 p-4 rounded-xl border border-gray-100 bg-gray-50">
            <div>
              <p className="text-sm font-medium text-gray-900">Weekly brief</p>
              <p className="text-xs text-gray-500">Every Monday: what changed last week, what did not, and how the readings went - nights read, readings that failed, pages read.</p>
            </div>
            <Toggle on={s.weekly} busy={busy} onChange={(v) => save({ weekly: v })} label="Weekly brief" />
          </div>
        </div>
      )}
    </div>
  )
}
