"use client"
/**
 * The company's own HubSpot figures for its monitored pages, as HubSpot reports them.
 *
 * Everything comes from GET /crm-figures/{companyId} (services/crm_figures), read with the
 * company's own HubSpot connection. Form submissions, deals created and deals won are shown
 * apart; amounts only as HubSpot holds them, in their own currency; no deal is attributed to a
 * change on a page, and nothing is scored.
 */
import { useEffect, useState } from "react"
import { apiFetch } from "@/lib/api"
import { pagePath } from "@/components/scan/ScanFindings"
import { PeriodPending } from "@/components/dashboard/YourFigures"
import { fmtDay, readAndConfirmed } from "@/lib/dates"

type Deal = { id: string; name: string | null; amount: number | null; currency: string | null; created: string | null; closed: string | null }
type Figures = {
  forms: number | null
  deals_created: Deal[]
  deals_won: Deal[]
  won_amount_by_currency: Record<string, number> | null
  won_without_amount: number
  won_without_currency?: number
  /** Deals in the period, none with a first page HubSpot recorded: a page's deal count is not known. */
  deals_by_page_unknown?: boolean
}
type Period = { start: string; end: string }
type Comparison = {
  change: { label: string; page?: string; first_read_at?: string; confirmed_at?: string }
  page: string
  status: string
  before_days?: { days: number; days_available: number; complete_on: string }
  after_days?: { days: number; days_available: number; complete_on: string }
  complete_on?: string
  before?: Period
  after?: Period
  before_figures?: Figures
  after_figures?: Figures
  other_changes: { label: string; page?: string; first_read_at?: string }[]
}
type Crm = {
  hubspot: { connected: boolean; hub_id?: number | string | null; forms_allowed?: boolean; needs?: string | null }
  status?: string
  recent_days?: number
  window_days?: number
  site?: Figures
  pages?: ({ page: string } & Figures)[]
  comparisons?: Comparison[]
  forms_status?: string
  forms_at_least?: boolean
  deals_at_least?: boolean
  deals_with_tracked_page?: number
}

const day = fmtDay
const money = (v: number, cur: string) => {
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency: cur, maximumFractionDigits: 2 }).format(v) }
  catch { return `${v.toLocaleString()} ${cur}` }
}
const formsCell = (v: number | null) => (v == null ? "—" : v.toLocaleString())
const dealsCell = (f: Figures, deals: Deal[]) => (f.deals_by_page_unknown ? "—" : deals.length.toLocaleString())

function Amounts({ f }: { f: Figures }) {
  const by = f.won_amount_by_currency
  const noCur = f.won_without_currency || 0
  if (!by && !f.won_without_amount && !noCur) return null
  return (
    <p className="text-[11px] text-gray-600 mt-1">
      {by && <>Amounts of the deals won, as in HubSpot: {Object.entries(by).map(([c, v]) => money(v, c)).join(" · ")}</>}
      {f.won_without_amount > 0 && <span className="text-gray-500">{by ? " · " : ""}{f.won_without_amount} won without an amount</span>}
      {noCur > 0 && <span className="text-gray-500">{by || f.won_without_amount ? " · " : ""}{noCur} won with an amount but no currency in HubSpot (not added up)</span>}
    </p>
  )
}

function DealList({ title, deals, won }: { title: string; deals: Deal[]; won: boolean }) {
  if (!deals.length) return null
  return (
    <details className="mt-1">
      <summary className="text-[11px] text-indigo-700 cursor-pointer">{title} ({deals.length})</summary>
      <ul className="mt-1 space-y-0.5">
        {deals.map((d) => (
          <li key={d.id} className="text-[11px] text-gray-700">
            <span className="font-medium">{d.name || "Untitled deal"}</span>
            {d.amount != null && (d.currency ? <span> · {money(d.amount, d.currency)}</span>
                                              : <span> · {d.amount.toLocaleString()} (no currency in HubSpot)</span>)}
            <span className="text-gray-500"> · created {day(d.created)}{won && d.closed ? `, closed ${day(d.closed)}` : ""}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}

function BeforeAfter({ b, a }: { b: Figures; a: Figures }) {
  return (
    <table className="w-full text-xs">
      <thead><tr className="text-[10px] uppercase tracking-wider text-gray-400">
        <th /><th className="text-right font-medium">Before</th><th className="text-right font-medium">After</th>
      </tr></thead>
      <tbody>
        <tr><td className="text-gray-500">Form submissions on the page</td><td className="text-right">{formsCell(b.forms)}</td><td className="text-right font-medium">{formsCell(a.forms)}</td></tr>
        <tr><td className="text-gray-500">Deals created</td><td className="text-right">{dealsCell(b, b.deals_created)}</td><td className="text-right font-medium">{dealsCell(a, a.deals_created)}</td></tr>
        <tr><td className="text-gray-500">Deals won</td><td className="text-right">{dealsCell(b, b.deals_won)}</td><td className="text-right font-medium">{dealsCell(a, a.deals_won)}</td></tr>
      </tbody>
      {(b.deals_by_page_unknown || a.deals_by_page_unknown) && (
        <tfoot><tr><td colSpan={3} className="pt-1 text-[11px] text-gray-500">“—” for deals: HubSpot recorded no first page for the contacts on the deals of that period.</td></tr></tfoot>
      )}
    </table>
  )
}

export default function HubSpotFigures({ companyId }: { companyId: string | null }) {
  const [crm, setCrm] = useState<Crm | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!companyId) return
    let cancelled = false
    apiFetch(`/crm-figures/${companyId}`)
      .then(async (r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then((d) => { if (!cancelled) setCrm(d) })
      .catch((e) => { if (!cancelled) setErr(e instanceof Error ? e.message : "Could not load") })
    return () => { cancelled = true }
  }, [companyId])

  if (!companyId) return null
  // Not connected: the Connect button is in Data Integrations; nothing to show here.
  if (crm && !crm.hubspot.connected) return null
  const h = crm?.hubspot
  const ready = crm && h?.connected && !h.needs && crm.status === "ok"

  return (
    <section id="hubspot-figures" className="bg-white border border-gray-200 rounded-xl px-5 py-5 scroll-mt-4">
      <h2 className="text-lg font-semibold text-gray-900">Your pipeline (HubSpot)</h2>
      <p className="text-sm text-gray-600 mt-0.5">
        Form submissions, deals created and deals won, as HubSpot reports them. Shown apart; amounts only as HubSpot holds
        them; no deal is credited to a change on a page.
      </p>

      {err && <p className="text-sm text-red-600 mt-2">Could not load your HubSpot figures ({err}).</p>}
      {!err && !crm && <p className="text-sm text-gray-500 animate-pulse mt-2">Loading…</p>}
      {crm && h?.needs === "reconnect" && (
        <p className="text-sm text-gray-700 mt-2">Your HubSpot connection has expired or was refused. Disconnect and connect it again in Data Integrations below.</p>
      )}
      {crm && h?.connected && !h.needs && crm.status && crm.status !== "ok" && (
        <p className="text-sm text-gray-500 italic mt-2">HubSpot did not answer; tried again on the next load.</p>
      )}

      {ready && (
        <>
          <h3 className="text-sm font-semibold text-gray-900 mt-4">Last {crm.recent_days} days, per monitored page</h3>
          <div className="mt-2 rounded-lg border border-gray-200">
            <table className="w-full text-xs">
              <thead><tr className="text-left text-gray-500">
                <th className="px-3 py-1.5 font-medium">Page</th>
                <th className="px-3 py-1.5 font-medium text-right">Form submissions</th>
                <th className="px-3 py-1.5 font-medium text-right">Deals created</th>
                <th className="px-3 py-1.5 font-medium text-right">Deals won</th>
              </tr></thead>
              <tbody>
                {(crm.pages || []).map((p) => (
                  <tr key={p.page} className="border-t border-gray-100 align-top">
                    <td className="px-3 py-1.5 text-gray-800 break-all">
                      {pagePath(p.page)}
                      {!p.deals_by_page_unknown && <>
                        <DealList title="Deals created" deals={p.deals_created} won={false} />
                        <DealList title="Deals won" deals={p.deals_won} won={true} />
                        <Amounts f={p} />
                      </>}
                    </td>
                    <td className="px-3 py-1.5 text-right">{formsCell(p.forms)}</td>
                    <td className="px-3 py-1.5 text-right">{dealsCell(p, p.deals_created)}</td>
                    <td className="px-3 py-1.5 text-right">{dealsCell(p, p.deals_won)}</td>
                  </tr>
                ))}
                {crm.site && (
                  <tr className="border-t border-gray-200 bg-gray-50">
                    <td className="px-3 py-1.5 text-gray-600">
                      Whole HubSpot account
                      <DealList title="Deals created" deals={crm.site.deals_created} won={false} />
                      <DealList title="Deals won" deals={crm.site.deals_won} won={true} />
                      <Amounts f={crm.site} />
                    </td>
                    <td className="px-3 py-1.5 text-right">{crm.forms_at_least ? "at least " : ""}{formsCell(crm.site.forms)}</td>
                    <td className="px-3 py-1.5 text-right">{crm.deals_at_least ? "at least " : ""}{crm.site.deals_created.length}</td>
                    <td className="px-3 py-1.5 text-right">{crm.deals_at_least ? "at least " : ""}{crm.site.deals_won.length}</td>
                  </tr>
                )}
              </tbody>
            </table>
            <div className="px-3 py-2 border-t border-gray-100 space-y-1 text-[11px] text-gray-500">
              <p>A form submission counts on the page HubSpot recorded it on. A deal counts on a page when a contact on the deal first reached your site on that page, as HubSpot’s tracking recorded it; nothing else ties a deal to a page.</p>
              {(crm.pages || []).some((p) => p.deals_by_page_unknown) ? (
                <p>“—” for deals on a page: HubSpot recorded no first page for the contacts on any deal of these days (its tracking code was not on your pages when they first came, or the contacts were added by hand), so the page they came from is not known. The whole account row counts them.</p>
              ) : crm.site && crm.site.deals_created.length > 0 && (crm.deals_with_tracked_page ?? 0) < crm.site.deals_created.length && (
                <p>{crm.deals_with_tracked_page} of {crm.site.deals_created.length} deals created in these days have a contact whose first page HubSpot recorded; the others count only for the whole account.</p>
              )}
              {crm.forms_status === "no_permission" && (
                <p>“—” for form submissions: HubSpot refused to show forms to this connection. In HubSpot, Connected apps → VectriOS → Data permissions: set the optional permission to All. Then Disconnect and Connect HubSpot here and, on HubSpot&apos;s page, tick “This includes access to the Forms API”.</p>
              )}
              {crm.forms_status === "unavailable" && (
                <p>“—” for form submissions: HubSpot did not answer for forms; tried again on the next load.</p>
              )}
            </div>
          </div>

          <h3 className="text-sm font-semibold text-gray-900 mt-6">Before and after your changes</h3>
          <p className="text-xs text-gray-500 mb-2">
            The same periods as for Google: the {crm.window_days} days before the first reading that showed a change, and the {crm.window_days} days
            from its confirmation. A description of the two periods, not the effect of the change.
          </p>
          {(crm.comparisons || []).length === 0 && <p className="text-sm text-gray-600">No confirmed change on your site yet.</p>}
          <ul className="space-y-3">
            {(crm.comparisons || []).map((c, i) => (
              <li key={i} className="rounded-lg border border-gray-200 px-4 py-3 text-sm">
                <p className="text-gray-900">
                  <span className="font-semibold">{c.change.label.charAt(0).toUpperCase() + c.change.label.slice(1)}</span> changed on {pagePath(c.page)}
                  <span className="text-gray-500"> · {readAndConfirmed(c.change.first_read_at, c.change.confirmed_at)}</span>
                </p>
                {c.before && c.after && (
                  <p className="text-[11px] text-gray-500 mt-0.5">Before: {day(c.before.start)} – {day(c.before.end)} · After: {day(c.after.start)} – {day(c.after.end)}{c.after.end >= new Date().toISOString().slice(0, 10) ? " (in progress)" : ""}</p>
                )}
                <div className="rounded bg-gray-50 px-3 py-2 mt-2">
                  {c.status === "period_not_complete" ? (
                    <PeriodPending p={c} source="HubSpot" late="a day is counted once it is over" />
                  ) : c.status === "too_old" ? (
                    <p className="text-xs text-gray-500 italic">Older than the HubSpot history read (180 days).</p>
                  ) : c.status === "ok" && c.before_figures && c.after_figures ? (
                    <BeforeAfter b={c.before_figures} a={c.after_figures} />
                  ) : <p className="text-xs text-gray-500 italic">No dates for this change.</p>}
                </div>
                {c.other_changes.length > 0 && (
                  <p className="text-[11px] text-amber-700 mt-2">
                    Also changed in these periods: {c.other_changes.map((o) => `${o.label}${o.page ? ` (${pagePath(o.page)})` : ""}, ${day(o.first_read_at)}`).join("; ")}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-gray-400 mt-3">Figures as HubSpot reports them; VectriOS estimates none.</p>
        </>
      )}
    </section>
  )
}
