"use client"
/**
 * What changed: every confirmed change on your site and on the competitors you track, newest
 * first - each change once, in one card (29 Nov 2026).
 *
 * Before, one change of a headline was shown four times: in Messaging changes, in "Changes on
 * these lines", under Google's before and after and under HubSpot's. Now the card of a change on
 * your own site carries the figures around it (GET /evidence, GET /crm-figures: the same label,
 * page and dates are the key), and successive changes of the same line are one card with its
 * history. The list is GET /changes/{companyId} (services/change_feed).
 */
import { useEffect, useState } from "react"
import { apiFetch } from "@/lib/api"
import { pagePath } from "@/components/scan/ScanFindings"
import { fmtDay, readAndConfirmed } from "@/lib/dates"
import { GoogleAround, type GoogleComparison, type GoogleEvidence } from "@/components/dashboard/YourFigures"
import { HubSpotAround, type HubSpotComparison, type HubSpotCrm } from "@/components/dashboard/HubSpotFigures"

type Change = {
  site: string
  you: boolean
  field: string
  label: string
  quoted: boolean
  page: string | null
  before: string | null
  after: string | null
  first_read_at: string | null
  confirmed_at: string | null
  /** What to look at next: a fixed sentence for the kind of change (services/change_guidance). */
  check?: string | null
}
type Dated = { label: string; page?: string | null; first_read_at?: string | null; confirmed_at?: string | null }

const key = (c: Dated) => `${c.label}|${c.page || ""}|${c.first_read_at || ""}|${c.confirmed_at || ""}`
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const show = (c: Change, t: string | null) =>
  !t ? "—" : c.quoted && t !== "not found" ? `“${t}”` : t === "not found" ? "Not found" : t
const today = () => new Date().toISOString().slice(0, 10)

function Around({ g, ev, h }: { g?: GoogleComparison; ev: GoogleEvidence | null; h?: HubSpotComparison }) {
  const period = g?.before && g?.after ? g : h?.before && h?.after ? h : null
  const others = (g?.other_changes?.length ? g.other_changes : h?.other_changes) || []
  if (!g && !h) return null
  return (
    <div className="mt-3 border-t border-gray-100 pt-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Your figures around this change</p>
      {period && (
        <p className="text-[11px] text-gray-500 mt-0.5">
          Before: {fmtDay(period.before!.start)} – {fmtDay(period.before!.end)} · After: {fmtDay(period.after!.start)} – {fmtDay(period.after!.end)}
          {period.after!.end >= today() ? " (in progress)" : ""}
        </p>
      )}
      <div className="grid gap-3 mt-2 sm:grid-cols-2 lg:grid-cols-3">
        {g && ev && <GoogleAround c={g} ev={ev} />}
        {h && <HubSpotAround c={h} />}
      </div>
      {others.length > 0 && (
        <p className="text-[11px] text-amber-700 mt-2">
          Also changed in these periods: {others.map((o) => `${o.label}${o.page ? ` (${pagePath(o.page)})` : ""}, ${fmtDay(o.first_read_at)}`).join("; ")}
        </p>
      )}
    </div>
  )
}

function BeforeAfterQuotes({ c }: { c: Change }) {
  return (
    <div className="grid sm:grid-cols-2 gap-2 mt-2 text-sm">
      <div className="rounded-lg bg-gray-50 border border-gray-200 px-3 py-2">
        <p className="text-[11px] text-gray-500 mb-0.5">Before</p>
        <p className="text-gray-700 break-words">{show(c, c.before)}</p>
      </div>
      <div className="rounded-lg bg-indigo-50/70 border border-indigo-100 px-3 py-2">
        <p className="text-[11px] text-indigo-500 mb-0.5">After</p>
        <p className="text-gray-900 break-words">{show(c, c.after)}</p>
      </div>
    </div>
  )
}

function Card({ list, ev, g, h, print }: {
  list: Change[]; ev: GoogleEvidence | null
  g: Map<string, GoogleComparison>; h: Map<string, HubSpotComparison>; print?: boolean
}) {
  const [c, ...earlier] = list
  return (
    <li className="rounded-xl border border-gray-200 px-4 py-4">
      {/* printed: a change and its figures stay on one page; a long history may continue on the next */}
      <div style={{ breakInside: "avoid" }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-sm text-gray-900">
          <span className="font-semibold">{c.you ? "Your site" : c.site}</span>
          {c.you && <span className="ml-1.5 text-[10px] font-semibold text-white bg-indigo-600 rounded px-1.5 py-px align-middle">you</span>}
          <span className="text-gray-600"> · {cap(c.label)} changed</span>
          {c.page && (
            <> <span className="text-gray-400">on</span>{" "}
              <a href={c.page} target="_blank" rel="noopener noreferrer" className="text-indigo-700 hover:underline">{pagePath(c.page)}</a>
            </>
          )}
        </p>
        <p className="text-xs text-gray-500">{cap(readAndConfirmed(c.first_read_at, c.confirmed_at))}</p>
      </div>
      <BeforeAfterQuotes c={c} />
      {c.check && (
        <p className="text-sm text-gray-700 mt-2.5 border-l-2 border-indigo-200 pl-3">
          <span className="font-semibold text-gray-900">What to check: </span>{c.check}
        </p>
      )}
      {c.you && <Around g={g.get(key(c))} ev={ev} h={h.get(key(c))} />}
      </div>
      {earlier.length > 0 && (
        // the report has no click: earlier changes are printed open
        <details className="mt-3" open={print}>
          <summary className="text-xs text-indigo-700 cursor-pointer">
            {earlier.length} earlier change{earlier.length > 1 ? "s" : ""} of this line
          </summary>
          <ul className="mt-2 space-y-3 border-l-2 border-gray-100 pl-3">
            {earlier.map((e) => (
              <li key={key(e)} style={{ breakInside: "avoid" }}>
                <p className="text-xs text-gray-500">{cap(readAndConfirmed(e.first_read_at, e.confirmed_at))}</p>
                <BeforeAfterQuotes c={e} />
                {e.you && <Around g={g.get(key(e))} ev={ev} h={h.get(key(e))} />}
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  )
}

export type { Change }

/** The changes, grouped by line, with the figures around yours. Shared by the dashboard and the report. */
export function ChangeList({ changes, ev, crm, print = false, limit }: {
  changes: Change[]; ev: GoogleEvidence | null; crm: HubSpotCrm | null; print?: boolean; limit?: number
}) {
  const googleReady = !!(ev?.google?.connected && !ev.google.needs)
  const g = new Map<string, GoogleComparison>(googleReady ? (ev!.comparisons || []).map((c) => [key(c.change), c]) : [])
  const hubReady = !!(crm?.hubspot?.connected && !crm.hubspot.needs && crm.status === "ok")
  const h = new Map<string, HubSpotComparison>(hubReady ? (crm!.comparisons || []).map((c) => [key(c.change), c]) : [])
  // successive changes of the same line on the same page of the same site: one card, newest first
  const groups: Change[][] = []
  const at = new Map<string, number>()
  for (const c of changes) {
    const k = `${c.site}|${c.field}|${pagePath(c.page)}`
    if (!at.has(k)) { at.set(k, groups.length); groups.push([]) }
    groups[at.get(k)!].push(c)
  }
  const [all, setAll] = useState(false)
  const shown = all || !limit ? groups : groups.slice(0, limit)
  if (!groups.length) return null
  return (
    <>
      <ul className="space-y-3">
        {shown.map((list) => <Card key={key(list[0]) + list[0].site} list={list} ev={googleReady ? ev : null} g={g} h={h} print={print} />)}
      </ul>
      {groups.length > shown.length && (
        <button onClick={() => setAll(true)} className="mt-3 text-xs text-indigo-700 hover:underline print:hidden">
          Show {groups.length - shown.length} more
        </button>
      )}
    </>
  )
}

export default function WhatChanged({ companyId }: { companyId: string | null }) {
  const [changes, setChanges] = useState<Change[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [ev, setEv] = useState<GoogleEvidence | null>(null)
  const [crm, setCrm] = useState<HubSpotCrm | null>(null)
  useEffect(() => {
    if (!companyId) return
    let cancelled = false
    apiFetch(`/changes/${companyId}`)
      .then(async (r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then((d) => { if (!cancelled) setChanges(d.changes || []) })
      .catch((e) => { if (!cancelled) setErr(e instanceof Error ? e.message : "Could not load") })
    // The figures around each change are optional: a source not connected shows nothing.
    apiFetch(`/evidence/${companyId}`).then((r) => (r.ok ? r.json() : null)).then((d) => { if (!cancelled) setEv(d) }).catch(() => {})
    apiFetch(`/crm-figures/${companyId}`).then((r) => (r.ok ? r.json() : null)).then((d) => { if (!cancelled) setCrm(d) }).catch(() => {})
    return () => { cancelled = true }
  }, [companyId])

  if (!companyId) return null

  return (
    <section id="what-changed" className="bg-white border border-gray-200 rounded-xl px-5 py-5 scroll-mt-4">
      <h2 className="text-lg font-semibold text-gray-900">What changed</h2>
      <p className="text-sm text-gray-600 mt-0.5">Confirmed changes on your site and on your competitors&apos; sites, newest first.</p>
      {err && <p className="text-sm text-red-600 mt-3">Could not load the changes ({err}).</p>}
      {!err && !changes && <p className="text-sm text-gray-500 animate-pulse mt-3">Loading…</p>}
      {changes && changes.length === 0 && (
        <p className="text-sm text-gray-600 mt-3">No confirmed change yet on your site or your competitors&apos; sites.</p>
      )}
      {changes && changes.length > 0 && (
        <div className="mt-4"><ChangeList changes={changes} ev={ev} crm={crm} limit={8} /></div>
      )}
    </section>
  )
}
